package com.kitchen.backend.dto;

import jakarta.validation.constraints.NotNull;
import lombok.*;

@Data
@NoArgsConstructor
@AllArgsConstructor
@Builder
public class InvestPartnerPaymentRequest {

    @NotNull(message = "Plan ID is required")
    private Long planId;

    @NotNull(message = "Partner ID is required")
    private Long partnerId;

    private String partnerName;

    private Long orderId;

    private String orderNumber;

    private Long payoutId;

    private Double orderInvestmentAmount;

    @NotNull(message = "Amount paid is required")
    private Double amountPaid;

    private String notes;

    private String paidAt;
}
