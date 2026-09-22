package com.kitchen.backend.config;

import com.kitchen.backend.entity.Tokens;
import com.kitchen.backend.repository.TokensRepository;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.stereotype.Component;
import org.springframework.web.servlet.HandlerInterceptor;

import java.io.IOException;
import java.time.LocalDateTime;
import java.util.Optional;

@Component
public class AuthInterceptor implements HandlerInterceptor {

    @Autowired
    private TokensRepository tokensRepository;

    @Override
    public boolean preHandle(HttpServletRequest request, HttpServletResponse response, Object handler) throws Exception {
        // Options requests are allowed (CORS preflight)
        if ("OPTIONS".equalsIgnoreCase(request.getMethod())) {
            return true;
        }

        String authHeader = request.getHeader("Authorization");
        
        if (authHeader == null || !authHeader.startsWith("Bearer ")) {
            writeErrorResponse(request, response, HttpServletResponse.SC_UNAUTHORIZED, "Access Token is missing or invalid");
            return false;
        }

        String tokenString = authHeader.substring(7).trim();
        Optional<Tokens> tokenOptional = tokensRepository.findByAccessToken(tokenString);

        if (tokenOptional.isEmpty()) {
            writeErrorResponse(request, response, HttpServletResponse.SC_UNAUTHORIZED, "Invalid Access Token");
            return false;
        }

        Tokens token = tokenOptional.get();

        if (token.getLoggedOut() != null && token.getLoggedOut()) {
            writeErrorResponse(request, response, HttpServletResponse.SC_UNAUTHORIZED, "Token has been logged out");
            return false;
        }

        if (token.getExpiresAt().isBefore(LocalDateTime.now())) {
            writeErrorResponse(request, response, HttpServletResponse.SC_UNAUTHORIZED, "Access Token has expired");
            return false;
        }

        if (token.getUser().getIsBlocked() != null && token.getUser().getIsBlocked()) {
            writeErrorResponse(request, response, HttpServletResponse.SC_FORBIDDEN, "User account is blocked");
            return false;
        }

        // Store user in request context in case we need it in controller
        request.setAttribute("currentUser", token.getUser());
        return true;
    }

    private void writeErrorResponse(HttpServletRequest request, HttpServletResponse response, int status, String message) throws IOException {
        response.setStatus(status);
        String origin = request.getHeader("Origin");
        if (origin != null && !origin.trim().isEmpty()) {
            response.setHeader("Access-Control-Allow-Origin", origin);
        } else {
            response.setHeader("Access-Control-Allow-Origin", "*");
        }
        response.setHeader("Access-Control-Allow-Credentials", "true");
        response.setHeader("Access-Control-Allow-Methods", "GET, POST, PUT, DELETE, OPTIONS, PATCH, HEAD");
        response.setHeader("Access-Control-Allow-Headers", "*");
        response.setContentType("application/json");
        response.setCharacterEncoding("UTF-8");
        String json = String.format("{\"statusCode\": %d, \"message\": \"%s\"}", status, message);
        response.getWriter().write(json);
    }
}
