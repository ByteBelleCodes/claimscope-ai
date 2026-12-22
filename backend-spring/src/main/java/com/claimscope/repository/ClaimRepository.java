package com.claimscope.repository;

import com.claimscope.entity.Claim;
import com.claimscope.entity.ClaimStatus;
import org.springframework.data.jpa.repository.JpaRepository;
import java.util.List;
import java.util.Optional;

public interface ClaimRepository extends JpaRepository<Claim, Long> {
    List<Claim> findAllByOrderByCreatedAtDesc();
    List<Claim> findBySubmittedByIdOrderByCreatedAtDesc(Long userId);
    Optional<Claim> findByIdempotencyKey(String idempotencyKey);
    long countByStatus(ClaimStatus status);
}
