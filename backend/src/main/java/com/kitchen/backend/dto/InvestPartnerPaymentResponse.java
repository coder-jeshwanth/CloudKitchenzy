package com.kitchen.backend.dto;

import lombok.*;

import java.time.LocalDateTime;

@Data
@NoArgsConstructor
@AllArgsConstructor
@Builder
public class InvestPartnerPaymentResponse {
    private Long id;
    private Long kitchenId;
    private Long planId;
    private Long partnerId;
    private String partnerName;
    private Long orderId;
    private String orderNumber;
    private Long payoutId;
    private Double orderInvestmentAmount;
    private Double amountPaid;
    private String notes;
    private LocalDateTime paidAt;
    private LocalDateTime createdAt;
}
