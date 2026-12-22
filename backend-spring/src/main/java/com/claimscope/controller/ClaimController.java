package com.claimscope.controller;

import com.claimscope.dto.ClaimDtos.*;
import com.claimscope.entity.User;
import com.claimscope.service.AuthService;
import com.claimscope.service.ClaimService;
import jakarta.validation.Valid;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.core.Authentication;
import org.springframework.web.bind.annotation.*;

import java.util.List;

@RestController
@RequestMapping("/api/claims")
public class ClaimController {
    private final ClaimService claimService;
    private final AuthService authService;

    public ClaimController(ClaimService claimService, AuthService authService) {
        this.claimService = claimService;
        this.authService = authService;
    }

    @PostMapping
    public ResponseEntity<ClaimResponse> submitClaim(
            @Valid @RequestBody CreateClaimRequest request,
            @RequestHeader(value = "Idempotency-Key", required = false) String idempotencyKey,
            Authentication authentication
    ) {
        User user = authService.getByEmail(authentication.getName());
        return ResponseEntity.status(HttpStatus.CREATED)
                .body(claimService.submitClaim(request, idempotencyKey, user));
    }

    @GetMapping
    public List<ClaimResponse> listClaims(Authentication authentication) {
        User user = authService.getByEmail(authentication.getName());
        return claimService.listClaims(user);
    }

    @GetMapping("/{id}")
    public ClaimResponse getClaim(@PathVariable Long id, Authentication authentication) {
        User user = authService.getByEmail(authentication.getName());
        return claimService.getClaimById(id, user);
    }

    @PatchMapping("/{id}/status")
    @PreAuthorize("hasRole('ADJUSTER')")
    public ClaimResponse updateStatus(
            @PathVariable Long id,
            @Valid @RequestBody UpdateClaimStatusRequest request
    ) {
        return claimService.updateStatus(id, request);
    }
}
