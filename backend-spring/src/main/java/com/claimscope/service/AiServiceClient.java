package com.claimscope.service;

import com.claimscope.dto.PolicyDtos.AiIngestResponse;
import com.claimscope.dto.QaDtos.AiAskPayload;
import com.claimscope.dto.QaDtos.AskResponse;
import com.claimscope.dto.TriageMessageDtos.TriageJobMessage;
import com.claimscope.dto.TriageMessageDtos.TriageResultMessage;
import com.claimscope.exception.ApiException;
import org.springframework.core.io.ByteArrayResource;
import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.stereotype.Service;
import org.springframework.util.LinkedMultiValueMap;
import org.springframework.util.MultiValueMap;
import org.springframework.web.client.RestClient;
import org.springframework.web.multipart.MultipartFile;

@Service
public class AiServiceClient {
    private final RestClient aiRestClient;

    public AiServiceClient(RestClient aiRestClient) {
        this.aiRestClient = aiRestClient;
    }

    public AiIngestResponse ingestPolicy(String policyNumber, MultipartFile file) {
        try {
            MultiValueMap<String, Object> body = new LinkedMultiValueMap<>();
            body.add("policyNumber", policyNumber);
            ByteArrayResource resource = new ByteArrayResource(file.getBytes()) {
                @Override
                public String getFilename() {
                    return file.getOriginalFilename() != null ? file.getOriginalFilename() : "policy.pdf";
                }
            };
            body.add("file", resource);

            AiIngestResponse resp = aiRestClient.post()
                    .uri("/api/policies/ingest")
                    .contentType(MediaType.MULTIPART_FORM_DATA)
                    .body(body)
                    .retrieve()
                    .body(AiIngestResponse.class);
            if (resp == null) {
                throw new ApiException(HttpStatus.BAD_GATEWAY, "Empty response from AI ingestion service.");
            }
            return resp;
        } catch (ApiException ex) {
            throw ex;
        } catch (Exception ex) {
            throw new ApiException(HttpStatus.BAD_GATEWAY, "Failed to ingest policy via AI service: " + ex.getMessage());
        }
    }

    public AskResponse askPolicyQuestion(AiAskPayload payload) {
        try {
            AskResponse resp = aiRestClient.post()
                    .uri("/api/qa/ask")
                    .contentType(MediaType.APPLICATION_JSON)
                    .body(payload)
                    .retrieve()
                    .body(AskResponse.class);
            if (resp == null) {
                throw new ApiException(HttpStatus.BAD_GATEWAY, "Empty response from AI QA service.");
            }
            return resp;
        } catch (ApiException ex) {
            throw ex;
        } catch (Exception ex) {
            throw new ApiException(HttpStatus.BAD_GATEWAY, "Policy QA service error: " + ex.getMessage());
        }
    }

    public TriageResultMessage evaluateClaimSync(TriageJobMessage job) {
        try {
            TriageResultMessage resp = aiRestClient.post()
                    .uri("/api/triage/evaluate")
                    .contentType(MediaType.APPLICATION_JSON)
                    .body(job)
                    .retrieve()
                    .body(TriageResultMessage.class);
            if (resp == null) {
                throw new ApiException(HttpStatus.BAD_GATEWAY, "Empty triage evaluation response.");
            }
            return resp;
        } catch (ApiException ex) {
            throw ex;
        } catch (Exception ex) {
            throw new ApiException(HttpStatus.BAD_GATEWAY, "Sync AI triage fallback failed: " + ex.getMessage());
        }
    }
}
