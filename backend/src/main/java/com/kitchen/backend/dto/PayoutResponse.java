package com.kitchen.backend.dto;

import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;

import java.time.LocalDateTime;

@Data
@NoArgsConstructor
@AllArgsConstructor
@Builder
public class PayoutResponse {

    private Long id;
    private String platform;
    private Double amount;
    private LocalDateTime payoutDate;
    private LocalDateTime periodFrom;
    private LocalDateTime periodTo;
    private String notes;
    private LocalDateTime createdAt;
    private LocalDateTime updatedAt;
}
