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
public class RecipeTransactionResponse {
    private Long id;
    private Long kitchenId;
    private Long recipeId;
    private String recipeName;
    private String transactionType; // "SOLD" or "WASTAGE"
    private Double units;
    private Double amount;
    private Long orderId;
    private String orderNumber;
    private String notes;
    private LocalDateTime timestamp;
    private String unit;
}
