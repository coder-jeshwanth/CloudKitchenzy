package com.kitchen.backend.service;

import com.kitchen.backend.dto.ApiResponse;
import com.kitchen.backend.dto.LoginRequest;
import com.kitchen.backend.dto.LoginResponse;
import com.kitchen.backend.dto.OnboardingRequest;
import com.kitchen.backend.dto.SignupRequest;
import com.kitchen.backend.dto.VerifyOtpRequest;

public interface UserService {
    ApiResponse registerAdmin(SignupRequest request);
    ApiResponse initiateLogin(LoginRequest request);
    LoginResponse verifyOtp(VerifyOtpRequest request);
    LoginResponse completeOnboarding(OnboardingRequest request);
}
