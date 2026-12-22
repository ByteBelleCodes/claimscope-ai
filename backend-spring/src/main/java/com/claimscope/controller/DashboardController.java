package com.claimscope.controller;

import com.claimscope.dto.TriageMessageDtos.DashboardMetricsResponse;
import com.claimscope.entity.User;
import com.claimscope.service.AuthService;
import com.claimscope.service.DashboardService;
import org.springframework.security.core.Authentication;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/api/dashboard")
public class DashboardController {
    private final DashboardService dashboardService;
    private final AuthService authService;

    public DashboardController(DashboardService dashboardService, AuthService authService) {
        this.dashboardService = dashboardService;
        this.authService = authService;
    }

    @GetMapping("/metrics")
    public DashboardMetricsResponse metrics(Authentication authentication) {
        User user = authService.getByEmail(authentication.getName());
        return dashboardService.getMetrics(user);
    }
}
