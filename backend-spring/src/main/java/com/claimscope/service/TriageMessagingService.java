package com.claimscope.service;

import com.claimscope.config.AppProperties;
import com.claimscope.dto.TriageMessageDtos.TriageJobMessage;
import com.claimscope.dto.TriageMessageDtos.TriageResultMessage;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.amqp.rabbit.annotation.RabbitListener;
import org.springframework.amqp.rabbit.core.RabbitTemplate;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.stereotype.Service;

@Service
public class TriageMessagingService {
    private static final Logger log = LoggerFactory.getLogger(TriageMessagingService.class);

    private final AppProperties props;
    private final ClaimService claimService;
    private final RabbitTemplate rabbitTemplate;

    public TriageMessagingService(
            AppProperties props,
            ClaimService claimService,
            @Autowired(required = false) RabbitTemplate rabbitTemplate
    ) {
        this.props = props;
        this.claimService = claimService;
        this.rabbitTemplate = rabbitTemplate;
    }

    public boolean publishTriageJob(TriageJobMessage job) {
        if (!props.rabbit().enabled() || rabbitTemplate == null) {
            return false;
        }
        try {
            rabbitTemplate.convertAndSend(
                    props.rabbit().exchange(),
                    props.rabbit().triageRequestRoutingKey(),
                    job
            );
            log.info("Dispatched async triage job claim={} key={}", job.claimNumber(), job.idempotencyKey());
            return true;
        } catch (Exception ex) {
            log.warn("RabbitMQ dispatch failed for claim={} ({}); falling back to sync AI call",
                    job.claimNumber(), ex.getMessage());
            return false;
        }
    }

    @RabbitListener(
            queues = "${app.rabbit.triage-result-queue:claims.triage.result.queue}",
            autoStartup = "${app.rabbit.enabled:true}"
    )
    public void onTriageResult(TriageResultMessage result) {
        log.info("Consumed triage result claim={} action={}", result.claimNumber(), result.recommendedAction());
        claimService.applyTriageResult(result);
    }
}
