package com.kitchen.backend.dto;

import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;

@Data
@NoArgsConstructor
@AllArgsConstructor
@Builder
public class RecipeVariantDto {
    private Long id;
    private String variantName;
    private Double recipeUnits;
    private Double variantCost;
    private Double sellingPrice;
}
