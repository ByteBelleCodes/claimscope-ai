import json
import logging
import threading
import time
from collections import OrderedDict

import pika

from app.config import settings
from app.models import TriageRequest
from app.policy_store import PolicyStore
from app.triage_engine import TriageEngine

logger = logging.getLogger("claimscope.worker")


class IdempotencyCache:
    """Bounded LRU set to ignore duplicate redelivered triage jobs."""

    def __init__(self, max_size: int = 5000) -> None:
        self._max_size = max_size
        self._store: OrderedDict[str, bool] = OrderedDict()
        self._lock = threading.Lock()

    def seen_or_add(self, key: str | None) -> bool:
        if not key:
            return False
        with self._lock:
            if key in self._store:
                self._store.move_to_end(key)
                return True
            self._store[key] = True
            if len(self._store) > self._max_size:
                self._store.popitem(last=False)
            return False


class TriageRabbitWorker(threading.Thread):
    """Background RabbitMQ consumer/publisher with retry & DLQ handling."""

    def __init__(self, policy_store: PolicyStore, engine: TriageEngine) -> None:
        super().__init__(daemon=True, name="triage-rabbit-worker")
        self.policy_store = policy_store
        self.engine = engine
        self.idempotency = IdempotencyCache()
        self._stop_event = threading.Event()

    def stop(self) -> None:
        self._stop_event.set()

    def _declare_topology(self, channel: pika.adapters.blocking_connection.BlockingChannel) -> None:
        channel.exchange_declare(exchange=settings.claims_exchange, exchange_type="direct", durable=True)
        channel.exchange_declare(exchange=settings.claims_dlx, exchange_type="direct", durable=True)

        channel.queue_declare(queue=settings.triage_dlq, durable=True)
        channel.queue_bind(
            queue=settings.triage_dlq,
            exchange=settings.claims_dlx,
            routing_key=settings.triage_dlq,
        )

        dlq_args = {
            "x-dead-letter-exchange": settings.claims_dlx,
            "x-dead-letter-routing-key": settings.triage_dlq,
        }
        channel.queue_declare(queue=settings.triage_request_queue, durable=True, arguments=dlq_args)
        channel.queue_bind(
            queue=settings.triage_request_queue,
            exchange=settings.claims_exchange,
            routing_key=settings.triage_request_routing_key,
        )

        channel.queue_declare(queue=settings.triage_result_queue, durable=True, arguments=dlq_args)
        channel.queue_bind(
            queue=settings.triage_result_queue,
            exchange=settings.claims_exchange,
            routing_key=settings.triage_result_routing_key,
        )

    def _handle_message(self, channel, method, properties, body: bytes) -> None:
        try:
            payload = json.loads(body.decode("utf-8"))
            req = TriageRequest(**payload)

            if self.idempotency.seen_or_add(req.idempotencyKey):
                logger.info("Skipping duplicate triage job idempotencyKey=%s", req.idempotencyKey)
                channel.basic_ack(delivery_tag=method.delivery_tag)
                return

            result = self.engine.evaluate(req)
            channel.basic_publish(
                exchange=settings.claims_exchange,
                routing_key=settings.triage_result_routing_key,
                body=json.dumps(result.model_dump()).encode("utf-8"),
                properties=pika.BasicProperties(
                    content_type="application/json",
                    delivery_mode=2,
                    message_id=req.idempotencyKey or "",
                ),
            )
            channel.basic_ack(delivery_tag=method.delivery_tag)
            logger.info("Processed triage job claim=%s action=%s", req.claimNumber, result.recommendedAction)
        except Exception as exc:
            logger.exception("Error processing triage job: %s", exc)
            headers = dict(properties.headers or {}) if properties else {}
            attempt = int(headers.get("x-retry-count", 0)) + 1
            if attempt <= settings.max_retries:
                headers["x-retry-count"] = attempt
                channel.basic_publish(
                    exchange=settings.claims_exchange,
                    routing_key=settings.triage_request_routing_key,
                    body=body,
                    properties=pika.BasicProperties(
                        content_type="application/json",
                        delivery_mode=2,
                        headers=headers,
                    ),
                )
                channel.basic_ack(delivery_tag=method.delivery_tag)
            else:
                # Reject without requeue so RabbitMQ routes to DLQ
                channel.basic_nack(delivery_tag=method.delivery_tag, requeue=False)

    def run(self) -> None:
        credentials = pika.PlainCredentials(settings.rabbitmq_user, settings.rabbitmq_pass)
        params = pika.ConnectionParameters(
            host=settings.rabbitmq_host,
            port=settings.rabbitmq_port,
            virtual_host=settings.rabbitmq_vhost,
            credentials=credentials,
            heartbeat=60,
        )
        while not self._stop_event.is_set():
            try:
                connection = pika.BlockingConnection(params)
                channel = connection.channel()
                self._declare_topology(channel)
                channel.basic_qos(prefetch_count=4)
                channel.basic_consume(
                    queue=settings.triage_request_queue,
                    on_message_callback=self._handle_message,
                )
                logger.info("Connected to RabbitMQ; listening on %s", settings.triage_request_queue)
                while not self._stop_event.is_set():
                    connection.process_data_events(time_limit=1)
                connection.close()
            except Exception as exc:
                logger.warning("RabbitMQ worker connection error (%s); retrying in 5s", exc)
                time.sleep(5)
