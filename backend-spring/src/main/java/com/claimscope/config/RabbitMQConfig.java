package com.claimscope.config;

import org.springframework.amqp.core.*;
import org.springframework.amqp.support.converter.Jackson2JsonMessageConverter;
import org.springframework.amqp.support.converter.MessageConverter;
import org.springframework.boot.autoconfigure.condition.ConditionalOnProperty;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;

@Configuration
@ConditionalOnProperty(name = "app.rabbit.enabled", havingValue = "true", matchIfMissing = true)
public class RabbitMQConfig {

    @Bean
    public DirectExchange claimsExchange(AppProperties props) {
        return new DirectExchange(props.rabbit().exchange(), true, false);
    }

    @Bean
    public DirectExchange claimsDlx(AppProperties props) {
        return new DirectExchange(props.rabbit().dlx(), true, false);
    }

    @Bean
    public Queue triageDlq(AppProperties props) {
        return QueueBuilder.durable(props.rabbit().triageDlq()).build();
    }

    @Bean
    public Queue triageRequestQueue(AppProperties props) {
        return QueueBuilder.durable(props.rabbit().triageRequestQueue())
                .withArgument("x-dead-letter-exchange", props.rabbit().dlx())
                .withArgument("x-dead-letter-routing-key", props.rabbit().triageDlq())
                .build();
    }

    @Bean
    public Queue triageResultQueue(AppProperties props) {
        return QueueBuilder.durable(props.rabbit().triageResultQueue())
                .withArgument("x-dead-letter-exchange", props.rabbit().dlx())
                .withArgument("x-dead-letter-routing-key", props.rabbit().triageDlq())
                .build();
    }

    @Bean
    public Binding triageRequestBinding(Queue triageRequestQueue, DirectExchange claimsExchange, AppProperties props) {
        return BindingBuilder.bind(triageRequestQueue)
                .to(claimsExchange)
                .with(props.rabbit().triageRequestRoutingKey());
    }

    @Bean
    public Binding triageResultBinding(Queue triageResultQueue, DirectExchange claimsExchange, AppProperties props) {
        return BindingBuilder.bind(triageResultQueue)
                .to(claimsExchange)
                .with(props.rabbit().triageResultRoutingKey());
    }

    @Bean
    public Binding triageDlqBinding(Queue triageDlq, DirectExchange claimsDlx, AppProperties props) {
        return BindingBuilder.bind(triageDlq)
                .to(claimsDlx)
                .with(props.rabbit().triageDlq());
    }

    @Bean
    public MessageConverter jsonMessageConverter() {
        return new Jackson2JsonMessageConverter();
    }
}
