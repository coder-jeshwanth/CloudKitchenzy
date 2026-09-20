package com.kitchen.backend.dto;

import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;

import java.time.LocalDateTime;
import java.util.List;

@Data
@NoArgsConstructor
@AllArgsConstructor
@Builder
public class RecipeResponse {
    private Long id;
    private Long kitchenId;
    private String name;
    private String description;
    private String imageUrl;
    private Double totalCost;
    private Double yieldVolume;
    private String unit;
    private Double currentStock;
    private Double costPerUnit;
    private Boolean isActive;
    private List<RecipeIngredientDto> ingredients;
    private List<RecipeVariantDto> variants;
    private LocalDateTime createdAt;
    private LocalDateTime updatedAt;
}
