package com.kitchen.backend.dto;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;

@Data
@NoArgsConstructor
@AllArgsConstructor
@Builder
public class RecipeTransactionRequest {
    @NotBlank(message = "Transaction type is required")
    private String transactionType; // "SOLD" or "WASTAGE"

    @NotNull(message = "Units must be specified")
    private Double units;

    private Double amount;
    private Double remainingStock;
    private String notes;
    private String date;
    private String unit;
}
