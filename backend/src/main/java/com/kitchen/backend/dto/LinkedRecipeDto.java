package com.kitchen.backend.dto;

import com.fasterxml.jackson.annotation.JsonIgnoreProperties;
import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;

@Data
@NoArgsConstructor
@AllArgsConstructor
@Builder
@JsonIgnoreProperties(ignoreUnknown = true)
public class LinkedRecipeDto {
    private Long id;
    private Long recipeId;
    private String recipeName;
    private Double recipeUnits;
    private String unit;
    private Double cost;
}
