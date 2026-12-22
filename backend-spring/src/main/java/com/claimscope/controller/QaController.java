package com.claimscope.controller;

import com.claimscope.dto.QaDtos.AskRequest;
import com.claimscope.dto.QaDtos.AskResponse;
import com.claimscope.service.QaProxyService;
import jakarta.validation.Valid;
import org.springframework.web.bind.annotation.*;

@RestController
@RequestMapping("/api/qa")
public class QaController {
    private final QaProxyService qaProxyService;

    public QaController(QaProxyService qaProxyService) {
        this.qaProxyService = qaProxyService;
    }

    @PostMapping("/ask")
    public AskResponse ask(@Valid @RequestBody AskRequest request) {
        return qaProxyService.ask(request);
    }
}
