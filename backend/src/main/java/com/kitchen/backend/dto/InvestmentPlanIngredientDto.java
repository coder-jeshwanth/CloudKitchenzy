package com.kitchen.backend.dto;

import lombok.*;

@Data
@NoArgsConstructor
@AllArgsConstructor
@Builder
public class InvestmentPlanIngredientDto {
    private Long inventoryItemId;
    private Long inventoryCategoryId;
    private String itemName;
    private String categoryName;
    private Double volumePerPlate;
    private String unit;
    private Double costPerUnit;
    private String stdUnit;
    private Double costPerPlate;
    private Double totalRequiredVolume;
    private Double totalEstimatedCost;
}
