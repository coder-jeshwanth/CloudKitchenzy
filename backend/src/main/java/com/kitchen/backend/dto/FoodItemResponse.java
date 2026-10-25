package com.kitchen.backend.dto;

import com.kitchen.backend.entity.FoodType;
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
public class FoodItemResponse {
    private Long id;
    private String name;
    private String description;
    private FoodType foodType;
    private String imageUrl;
    private Boolean isVariant;
    private List<Long> categoryIds;
    private List<String> categoryNames;
    private List<LinkedIngredientDto> linkedIngredients;
    private List<LinkedPackagingDto> linkedPackagings;
    private List<LinkedRecipeDto> linkedRecipes;
    private List<VariantDto> variants;
    private List<ConditionDto> conditions;
    private List<ChannelPriceDto> channelPrices;
    private List<CompetitorPriceDto> competitorPrices;
    private List<ProfitAnalysisDto> profitAnalyses;
    private Integer orderNumber;
    private LocalDateTime createdAt;
}
