package com.claimscope;

import com.claimscope.config.AppProperties;
import org.springframework.boot.SpringApplication;
import org.springframework.boot.autoconfigure.SpringBootApplication;
import org.springframework.boot.context.properties.EnableConfigurationProperties;

@SpringBootApplication
@EnableConfigurationProperties(AppProperties.class)
public class ClaimScopeApplication {
    public static void main(String[] args) {
        SpringApplication.run(ClaimScopeApplication.class, args);
    }
}
