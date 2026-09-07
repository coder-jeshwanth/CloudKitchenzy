package com.kitchen.backend.service.impl;

import com.kitchen.backend.dto.*;
import com.kitchen.backend.entity.Otp;
import com.kitchen.backend.entity.Tokens;
import com.kitchen.backend.entity.User;
import com.kitchen.backend.entity.UserType;
import com.kitchen.backend.repository.TokensRepository;
import com.kitchen.backend.repository.UserRepository;
import com.kitchen.backend.service.EmailService;
import com.kitchen.backend.service.OtpService;
import com.kitchen.backend.service.UserService;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.web.server.ResponseStatusException;

import java.time.LocalDate;
import java.time.LocalDateTime;
import java.time.format.DateTimeFormatter;
import java.time.format.DateTimeParseException;
import java.util.Optional;
import java.util.UUID;

@Service
public class UserServiceImpl implements UserService {

    @Autowired
    private UserRepository userRepository;

    @Autowired
    private TokensRepository tokensRepository;

    @Autowired
    private OtpService otpService;

    @Autowired
    private EmailService emailService;

    private final DateTimeFormatter dobFormatter = DateTimeFormatter.ofPattern("dd/MM/yyyy");

    @Override
    public ApiResponse registerAdmin(SignupRequest request) {
        // Validate date of birth format
        LocalDate dob;
        try {
            dob = LocalDate.parse(request.getDob(), dobFormatter);
        } catch (DateTimeParseException e) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Date of birth must be in dd/mm/yyyy format");
        }

        // Check if email already exists
        Optional<User> existingUser = userRepository.findByEmail(request.getMail());
        if (existingUser.isPresent()) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Email is already registered");
        }

        User user = User.builder()
                .name(request.getName())
                .gender(request.getGender())
                .dob(dob)
                .email(request.getMail())
                .type(UserType.ADMIN)
                .isBlocked(false)
                .build();

        userRepository.save(user);

        return ApiResponse.builder()
                .statusCode(200)
                .message("admin created successfully")
                .build();
    }

    @Override
    public ApiResponse initiateLogin(LoginRequest request) {
        String email = request.getEmail();
        
        // Check if user exists and is an admin
        Optional<User> userOptional = userRepository.findByEmail(email);
        if (userOptional.isEmpty()) {
            throw new ResponseStatusException(HttpStatus.UNAUTHORIZED, "Unauthorized: User not found");
        }

        User user = userOptional.get();
        if (user.getType() != UserType.ADMIN) {
            throw new ResponseStatusException(HttpStatus.FORBIDDEN, "Access denied: User is not an admin");
        }

        if (user.getIsBlocked() != null && user.getIsBlocked()) {
            throw new ResponseStatusException(HttpStatus.FORBIDDEN, "Access denied: User is blocked");
        }

        // Generate OTP
        Otp otp = otpService.generateOtp(email, "EMAIL_LOGIN");

        // Send OTP email
        String emailBody = "Your Hungry Yard OTP is: " + otp.getOtpCode() + "\nThis OTP is valid for 5 minutes.";
        emailService.sendEmail(email, "Hungry Yard Login OTP", emailBody);

        return ApiResponse.builder()
                .statusCode(200)
                .message("OTP sent successfully")
                .build();
    }

    @Override
    public LoginResponse verifyOtp(VerifyOtpRequest request) {
        String email = request.getEmail();
        String otpCode = request.getOtp();

        // 1. Verify OTP
        boolean isOtpValid = otpService.verifyOtp(email, "EMAIL_LOGIN", otpCode);
        if (!isOtpValid) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Invalid or expired OTP");
        }

        // 2. Fetch the User
        Optional<User> userOptional = userRepository.findByEmail(email);
        if (userOptional.isEmpty()) {
            throw new ResponseStatusException(HttpStatus.UNAUTHORIZED, "User not found");
        }

        User user = userOptional.get();
        if (user.getType() != UserType.ADMIN) {
            throw new ResponseStatusException(HttpStatus.FORBIDDEN, "Access denied: User is not an admin");
        }

        // 3. Generate Access Token
        String accessTokenString = UUID.randomUUID().toString();
        Tokens token = Tokens.builder()
                .accessToken(accessTokenString)
                .createdAt(LocalDateTime.now())
                .expiresAt(LocalDateTime.now().plusDays(30)) // Token valid for 30 days
                .loggedOut(false)
                .user(user)
                .build();

        tokensRepository.save(token);

        return LoginResponse.builder()
                .statusCode(200)
                .message("loggedIn successfully")
                .name(user.getName())
                .accessToken(accessTokenString)
                .build();
    }
}
