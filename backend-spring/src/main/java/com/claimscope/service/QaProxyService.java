package com.claimscope.service;

import com.claimscope.dto.QaDtos.AiAskPayload;
import com.claimscope.dto.QaDtos.AskRequest;
import com.claimscope.dto.QaDtos.AskResponse;
import com.claimscope.entity.Policy;
import org.springframework.stereotype.Service;

@Service
public class QaProxyService {
    private final PolicyService policyService;
    private final AiServiceClient aiServiceClient;

    public QaProxyService(PolicyService policyService, AiServiceClient aiServiceClient) {
        this.policyService = policyService;
        this.aiServiceClient = aiServiceClient;
    }

    public AskResponse ask(AskRequest request) {
        Policy policy = policyService.getByPolicyNumber(request.policyNumber());
        int topK = request.topK() != null ? Math.min(Math.max(request.topK(), 1), 10) : 4;
        AiAskPayload payload = new AiAskPayload(
                policy.getPolicyNumber(),
                request.question(),
                policy.getExtractedText(),
                topK
        );
        return aiServiceClient.askPolicyQuestion(payload);
    }
}
