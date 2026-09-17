package com.kitchen.backend.dto;

import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;

@Data
@NoArgsConstructor
@AllArgsConstructor
@Builder
public class LoginResponse {
    private int statusCode;
    private String message;
    private String name;
    private String accessToken;
    private Boolean needsOnboarding;
    private String kitchenName;
}
