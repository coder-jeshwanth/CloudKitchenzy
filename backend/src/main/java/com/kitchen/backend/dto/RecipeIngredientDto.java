package com.kitchen.backend.dto;

import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;

@Data
@NoArgsConstructor
@AllArgsConstructor
@Builder
public class RecipeIngredientDto {
    private Long id;
    private Long inventoryItemId;
    private String ingredientName;
    private Double startingStock;
    private Double remainingStock;
    private Double consumedUnits;
    private String unit;
    private Double costPerUnit;
    private Double subtotalCost;
}
