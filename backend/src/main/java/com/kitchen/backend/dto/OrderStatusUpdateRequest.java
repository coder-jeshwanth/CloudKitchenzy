package com.kitchen.backend.dto;

import jakarta.validation.constraints.NotBlank;
import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;

@Data
@NoArgsConstructor
@AllArgsConstructor
@Builder
public class OrderStatusUpdateRequest {
    @NotBlank(message = "Status cannot be blank")
    private String status; // "PLACED", "PREPARING", "READY", "COMPLETED", "CANCELLED"
}