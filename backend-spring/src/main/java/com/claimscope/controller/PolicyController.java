package com.claimscope.controller;

import com.claimscope.dto.PolicyDtos.PolicyResponse;
import com.claimscope.entity.User;
import com.claimscope.service.AuthService;
import com.claimscope.service.PolicyService;
import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.Authentication;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.multipart.MultipartFile;

import java.util.List;

@RestController
@RequestMapping("/api/policies")
public class PolicyController {
    private final PolicyService policyService;
    private final AuthService authService;

    public PolicyController(PolicyService policyService, AuthService authService) {
        this.policyService = policyService;
        this.authService = authService;
    }

    @GetMapping
    public List<PolicyResponse> listPolicies() {
        return policyService.listPolicies();
    }

    @PostMapping(value = "/upload", consumes = MediaType.MULTIPART_FORM_DATA_VALUE)
    public ResponseEntity<PolicyResponse> uploadPolicy(
            @RequestParam("policyNumber") String policyNumber,
            @RequestParam("policyholderName") String policyholderName,
            @RequestParam(value = "lineOfBusiness", defaultValue = "HOMEOWNERS_AUTO") String lineOfBusiness,
            @RequestPart("file") MultipartFile file,
            Authentication authentication
    ) {
        User user = authService.getByEmail(authentication.getName());
        PolicyResponse saved = policyService.uploadPolicy(policyNumber, policyholderName, lineOfBusiness, file, user);
        return ResponseEntity.status(HttpStatus.CREATED).body(saved);
    }
}
