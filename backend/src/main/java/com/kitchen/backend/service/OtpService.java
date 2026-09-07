package com.kitchen.backend.service;

import com.kitchen.backend.entity.Otp;

public interface OtpService {
    Otp generateOtp(String targetValue, String otpType);
    boolean verifyOtp(String targetValue, String otpType, String code);
}
