package com.kitchen.backend.dto;

import jakarta.validation.constraints.NotBlank;
import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;

import java.util.List;

@Data
@NoArgsConstructor
@AllArgsConstructor
@Builder
public class RecipeRequest {
    @NotBlank(message = "Recipe name is required")
    private String name;

    private String description;
    private String imageUrl;
    private Double totalCost;
    private Double yieldVolume;
    private String unit;
    private Double currentStock;
    private Double costPerUnit;
    private String preparationDate;
    private Boolean isActive;
    private List<RecipeIngredientDto> ingredients;
    private List<RecipeVariantDto> variants;
}
