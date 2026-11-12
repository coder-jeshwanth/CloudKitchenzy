package com.kitchen.backend.dto;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import lombok.*;

@Data
@NoArgsConstructor
@AllArgsConstructor
@Builder
public class InvestStockOwnershipRequest {

    @NotNull(message = "Partner ID is required")
    private Long partnerId;

    private String partnerName;

    private Long planId;

    @NotBlank(message = "Item type is required")
    private String itemType; // "inventory" | "packaging"

    @NotNull(message = "Item ID is required")
    private Long itemId;

    @NotBlank(message = "Item name is required")
    private String itemName;

    @NotNull(message = "Quantity is required")
    private Double quantity;

    private String unit;

    @NotNull(message = "Amount is required")
    private Double amount;

    private String timestamp;
}
