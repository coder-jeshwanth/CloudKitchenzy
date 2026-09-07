package com.kitchen.backend.service.impl;

import com.kitchen.backend.entity.Otp;
import com.kitchen.backend.repository.OtpRepository;
import com.kitchen.backend.service.OtpService;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.stereotype.Service;

import java.time.LocalDateTime;
import java.util.Optional;
import java.util.Random;

@Service
public class OtpServiceImpl implements OtpService {

    @Autowired
    private OtpRepository otpRepository;

    private final Random random = new Random();

    @Override
    public Otp generateOtp(String targetValue, String otpType) {
        String code = String.format("%06d", random.nextInt(1000000));
        
        Otp otp = Otp.builder()
                .otpCode(code)
                .otpType(otpType)
                .targetValue(targetValue)
                .createdAt(LocalDateTime.now())
                .expiresAt(LocalDateTime.now().plusMinutes(5)) // OTP expires in 5 minutes
                .attempt(0)
                .isVerified(false)
                .build();

        return otpRepository.save(otp);
    }

    @Override
    public boolean verifyOtp(String targetValue, String otpType, String code) {
        Optional<Otp> otpOptional = otpRepository.findFirstByTargetValueAndOtpTypeOrderByCreatedAtDesc(targetValue, otpType);
        
        if (otpOptional.isEmpty()) {
            return false;
        }

        Otp otp = otpOptional.get();

        if (otp.getIsVerified()) {
            return false; // Already verified
        }

        if (otp.getExpiresAt().isBefore(LocalDateTime.now())) {
            return false; // Expired
        }

        if (otp.getAttempt() >= 5) {
            return false; // Too many attempts
        }

        // Increment attempts
        otp.setAttempt(otp.getAttempt() + 1);
        otpRepository.save(otp);

        if (otp.getOtpCode().equals(code)) {
            otp.setIsVerified(true);
            otpRepository.save(otp);
            return true;
        }

        return false;
    }
}
