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
public class StaffSalaryPaymentResponse {
    private Long id;
    private Long kitchenId;
    private Long staffId;
    private String staffName;
    private Double amount;
    private LocalDateTime paymentDate;
    private String paymentMonth;
    private String paymentMode;
    private String notes;
    private LocalDateTime createdAt;
}
