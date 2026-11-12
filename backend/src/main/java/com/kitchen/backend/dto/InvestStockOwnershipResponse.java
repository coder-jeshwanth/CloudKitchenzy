package com.kitchen.backend.dto;

import lombok.*;
import java.time.LocalDateTime;

@Data
@NoArgsConstructor
@AllArgsConstructor
@Builder
public class InvestStockOwnershipResponse {
    private Long id;
    private Long kitchenId;
    private Long partnerId;
    private String partnerName;
    private Long planId;
    private String itemType;
    private Long itemId;
    private String itemName;
    private Double quantity;
    private String unit;
    private Double amount;
    private LocalDateTime timestamp;
    private LocalDateTime createdAt;
}
