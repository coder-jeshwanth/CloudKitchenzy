package com.kitchen.backend.dto;

import com.fasterxml.jackson.annotation.JsonAlias;
import com.fasterxml.jackson.annotation.JsonIgnoreProperties;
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
@JsonIgnoreProperties(ignoreUnknown = true)
public class FoodItemAddRequest {
    @NotBlank(message = "Item name is required")
    private String name;

    private String description;

    @JsonAlias({"foodType", "food_type", "isVeg"})
    private String foodType;

    @JsonAlias({"categoryIds", "category_ids", "foodCategoryId", "foodCategoryIds"})
    private List<Long> categoryIds;

    @JsonAlias({"imageUrl", "image_url"})
    private String imageUrl;

    @JsonAlias({"isVariant", "is_variant", "hasVariants"})
    private Boolean isVariant;

    @JsonAlias({"linkedIngredients", "ingredients"})
    private List<LinkedIngredientDto> linkedIngredients;

    @JsonAlias({"linkedPackagings", "linked_packagings", "packagings", "packagingList"})
    private List<LinkedPackagingDto> linkedPackagings;

    @JsonAlias({"linkedRecipes", "linked_recipes", "recipes", "recipeList"})
    private List<LinkedRecipeDto> linkedRecipes;

    @JsonAlias({"variants", "formVariants"})
    private List<VariantDto> variants;

    @JsonAlias({"conditions", "formConditions"})
    private List<ConditionDto> conditions;

    @JsonAlias({"channelPrices", "channel_prices", "prices", "platformPrices"})
    private List<ChannelPriceDto> channelPrices;

    @JsonAlias({"competitorPrices", "competitors", "marketPrices"})
    private List<CompetitorPriceDto> competitorPrices;

    @JsonAlias({"profitAnalyses", "profit_analyses", "profitAnalysis", "profit_analysis"})
    private List<ProfitAnalysisDto> profitAnalyses;
}
