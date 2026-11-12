package com.kitchen.backend.dto;

import jakarta.validation.constraints.NotBlank;
import lombok.*;

@Data
@NoArgsConstructor
@AllArgsConstructor
@Builder
public class InvestPartnerRequest {

    @NotBlank(message = "Partner name is required")
    private String name;

    private String photo;

    private String phone;

    private String email;

    private String notes;
}
