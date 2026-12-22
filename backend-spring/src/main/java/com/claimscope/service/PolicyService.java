package com.claimscope.service;

import com.claimscope.dto.PolicyDtos.AiIngestResponse;
import com.claimscope.dto.PolicyDtos.PolicyResponse;
import com.claimscope.entity.Policy;
import com.claimscope.entity.User;
import com.claimscope.exception.ApiException;
import com.claimscope.exception.ResourceNotFoundException;
import com.claimscope.repository.PolicyRepository;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.multipart.MultipartFile;

import java.util.List;

@Service
public class PolicyService {
    private final PolicyRepository policyRepository;
    private final AiServiceClient aiServiceClient;

    public PolicyService(PolicyRepository policyRepository, AiServiceClient aiServiceClient) {
        this.policyRepository = policyRepository;
        this.aiServiceClient = aiServiceClient;
    }

    @Transactional
    public PolicyResponse uploadPolicy(
            String policyNumber,
            String policyholderName,
            String lineOfBusiness,
            MultipartFile file,
            User uploader
    ) {
        if (file == null || file.isEmpty()) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "Please attach a non-empty PDF or TXT policy document.");
        }
        String normalizedNumber = policyNumber.trim().toUpperCase();
        AiIngestResponse ingested = aiServiceClient.ingestPolicy(normalizedNumber, file);

        Policy policy = policyRepository.findByPolicyNumber(normalizedNumber).orElseGet(Policy::new);
        policy.setPolicyNumber(normalizedNumber);
        policy.setPolicyholderName(policyholderName.trim());
        policy.setLineOfBusiness(lineOfBusiness.trim().toUpperCase());
        policy.setFilename(ingested.filename());
        policy.setExtractedText(ingested.extractedText());
        policy.setChunkCount(ingested.chunkCount());
        policy.setUploadedBy(uploader);

        policy = policyRepository.save(policy);
        return toResponse(policy);
    }

    public List<PolicyResponse> listPolicies() {
        return policyRepository.findAll().stream()
                .map(PolicyService::toResponse)
                .toList();
    }

    public Policy getByPolicyNumber(String policyNumber) {
        return policyRepository.findByPolicyNumber(policyNumber.trim().toUpperCase())
                .orElseThrow(() -> new ResourceNotFoundException("Policy not found: " + policyNumber));
    }

    public static PolicyResponse toResponse(Policy policy) {
        return new PolicyResponse(
                policy.getId(),
                policy.getPolicyNumber(),
                policy.getPolicyholderName(),
                policy.getLineOfBusiness(),
                policy.getFilename(),
                policy.getChunkCount() != null ? policy.getChunkCount() : 0,
                policy.getCreatedAt()
        );
    }
}
