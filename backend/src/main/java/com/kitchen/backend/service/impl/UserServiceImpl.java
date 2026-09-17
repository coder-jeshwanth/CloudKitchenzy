package com.kitchen.backend.service.impl;

import com.kitchen.backend.dto.*;
import com.kitchen.backend.entity.Kitchen;
import com.kitchen.backend.entity.Otp;
import com.kitchen.backend.entity.Tokens;
import com.kitchen.backend.entity.User;
import com.kitchen.backend.entity.UserType;
import com.kitchen.backend.repository.KitchenRepository;
import com.kitchen.backend.repository.TokensRepository;
import com.kitchen.backend.repository.UserRepository;
import com.kitchen.backend.service.EmailService;
import com.kitchen.backend.service.KitchenContextService;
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
    private KitchenRepository kitchenRepository;

    @Autowired
    private KitchenContextService kitchenContextService;

    @Autowired
    private OtpService otpService;

    @Autowired
    private EmailService emailService;

    private final DateTimeFormatter dobFormatter = DateTimeFormatter.ofPattern("dd/MM/yyyy");

    private LocalDate parseDob(String dobStr) {
        if (dobStr == null || dobStr.trim().isEmpty()) {
            return null;
        }
        String cleanDob = dobStr.trim();
        try {
            return LocalDate.parse(cleanDob); // handles yyyy-MM-dd (standard HTML5 date)
        } catch (Exception e1) {
            try {
                return LocalDate.parse(cleanDob, dobFormatter); // handles dd/MM/yyyy
            } catch (Exception e2) {
                throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Date of birth must be in YYYY-MM-DD or DD/MM/YYYY format");
            }
        }
    }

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
        String email = request.getEmail() != null ? request.getEmail().trim().toLowerCase() : "";
        if (email.isEmpty()) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Email address is required");
        }
        
        // Check if user exists and verify account status
        Optional<User> userOptional = userRepository.findByEmail(email);
        if (userOptional.isPresent()) {
            User user = userOptional.get();
            if (user.getType() != UserType.ADMIN) {
                throw new ResponseStatusException(HttpStatus.FORBIDDEN, "Access denied: User is not an admin");
            }
            if (user.getIsBlocked() != null && user.getIsBlocked()) {
                throw new ResponseStatusException(HttpStatus.FORBIDDEN, "Access denied: User is blocked");
            }
        }

        // Generate OTP (works for both existing users and new onboarding users)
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
        String email = request.getEmail() != null ? request.getEmail().trim().toLowerCase() : "";
        String otpCode = request.getOtp() != null ? request.getOtp().trim() : "";

        // 1. Verify OTP
        boolean isOtpValid = otpService.verifyOtp(email, "EMAIL_LOGIN", otpCode);
        if (!isOtpValid) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Invalid or expired OTP");
        }

        // 2. Fetch or create the User
        Optional<User> userOptional = userRepository.findByEmail(email);
        User user;
        boolean isNewUser = false;
        if (userOptional.isEmpty()) {
            isNewUser = true;
            user = User.builder()
                    .email(email)
                    .name("")
                    .type(UserType.ADMIN)
                    .isBlocked(false)
                    .build();
            user = userRepository.save(user);
        } else {
            user = userOptional.get();
            if (user.getType() != UserType.ADMIN) {
                throw new ResponseStatusException(HttpStatus.FORBIDDEN, "Access denied: User is not an admin");
            }
            if (user.getIsBlocked() != null && user.getIsBlocked()) {
                throw new ResponseStatusException(HttpStatus.FORBIDDEN, "Access denied: User is blocked");
            }
        }

        // 3. Determine if onboarding is needed
        Optional<Kitchen> kitchenOptional = kitchenRepository.findFirstByUserId(user.getId());
        boolean hasName = user.getName() != null && !user.getName().trim().isEmpty();
        boolean hasKitchen = kitchenOptional.isPresent() && kitchenOptional.get().getName() != null && !kitchenOptional.get().getName().trim().isEmpty();
        boolean needsOnboarding = isNewUser || !hasName || !hasKitchen;

        // 4. Generate Access Token
        String accessTokenString = UUID.randomUUID().toString();
        Tokens token = Tokens.builder()
                .accessToken(accessTokenString)
                .createdAt(LocalDateTime.now())
                .expiresAt(LocalDateTime.now().plusDays(30)) // Token valid for 30 days
                .loggedOut(false)
                .user(user)
                .build();

        tokensRepository.save(token);

        String kitchenName = kitchenOptional.map(Kitchen::getName).orElse(null);

        return LoginResponse.builder()
                .statusCode(200)
                .message(needsOnboarding ? "OTP verified. Please complete your kitchen onboarding." : "loggedIn successfully")
                .name(user.getName())
                .accessToken(accessTokenString)
                .needsOnboarding(needsOnboarding)
                .kitchenName(kitchenName)
                .build();
    }

    @Override
    public LoginResponse completeOnboarding(OnboardingRequest request) {
        User currentUser = kitchenContextService.getCurrentUser();
        if (currentUser == null || currentUser.getId() == null) {
            throw new ResponseStatusException(HttpStatus.UNAUTHORIZED, "Unauthorized: Please authenticate to complete onboarding");
        }

        // Fetch managed user from DB
        User user = userRepository.findById(currentUser.getId())
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "User not found"));

        if (user.getIsBlocked() != null && user.getIsBlocked()) {
            throw new ResponseStatusException(HttpStatus.FORBIDDEN, "Access denied: User is blocked");
        }

        // 1. Update user profile
        LocalDate dob = parseDob(request.getDob());
        user.setName(request.getName().trim());
        user.setGender(request.getGender().trim());
        user.setDob(dob);
        user = userRepository.save(user);

        // 2. Create or update kitchen
        String kName = request.getKitchenName().trim();
        Optional<Kitchen> kitchenOpt = kitchenRepository.findFirstByUserId(user.getId());
        Kitchen kitchen;
        if (kitchenOpt.isPresent()) {
            kitchen = kitchenOpt.get();
            kitchen.setName(kName);
            kitchen.setUpdatedAt(LocalDateTime.now());
        } else {
            kitchen = Kitchen.builder()
                    .name(kName)
                    .userId(user.getId())
                    .createdAt(LocalDateTime.now())
                    .updatedAt(LocalDateTime.now())
                    .build();
        }
        kitchen = kitchenRepository.save(kitchen);

        return LoginResponse.builder()
                .statusCode(200)
                .message("Onboarding completed successfully")
                .name(user.getName())
                .kitchenName(kitchen.getName())
                .needsOnboarding(false)
                .build();
    }
}
