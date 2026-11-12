package com.kitchen.backend.dto;

import lombok.*;

@Data
@NoArgsConstructor
@AllArgsConstructor
@Builder
public class InvestmentPlanPackagingDto {
    private Long packagingItemId;
    private String name;
    private Double quantityPerPlate;
    private String unitType;
    private Double pricePerPiece;
    private Double costPerPlate;
    private Double totalRequiredQuantity;
    private Double totalEstimatedCost;
}
