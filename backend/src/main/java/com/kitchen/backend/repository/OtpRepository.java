package com.kitchen.backend.repository;

import com.kitchen.backend.entity.Otp;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.stereotype.Repository;

import java.util.Optional;

@Repository
public interface OtpRepository extends JpaRepository<Otp, Long> {
    Optional<Otp> findFirstByTargetValueAndOtpTypeOrderByCreatedAtDesc(String targetValue, String otpType);
}
