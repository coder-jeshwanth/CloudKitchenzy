package com.kitchen.backend.dto;

import lombok.*;
import java.time.LocalDateTime;

@Data
@NoArgsConstructor
@AllArgsConstructor
@Builder
public class InvestPartnerResponse {
    private Long id;
    private Long kitchenId;
    private String name;
    private String photo;
    private String phone;
    private String email;
    private String notes;
    private LocalDateTime createdAt;
    private LocalDateTime updatedAt;
}
