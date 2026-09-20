package com.kitchen.backend.dto;

import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;

@Data
@NoArgsConstructor
@AllArgsConstructor
@Builder
public class RecipeStatsResponse {
    private long totalRecipes;
    private long activeRecipes;
    private long inactiveRecipes;
}
