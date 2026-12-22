package com.claimscope.repository;

import com.claimscope.entity.TriageReport;
import org.springframework.data.jpa.repository.JpaRepository;
import java.util.Optional;

public interface TriageReportRepository extends JpaRepository<TriageReport, Long> {
    Optional<TriageReport> findByClaimId(Long claimId);
    Optional<TriageReport> findByIdempotencyKey(String idempotencyKey);
}
