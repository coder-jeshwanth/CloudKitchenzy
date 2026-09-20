package com.kitchen.backend.dto;

import com.fasterxml.jackson.annotation.JsonAlias;
import com.fasterxml.jackson.annotation.JsonIgnoreProperties;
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
public class VariantDto {
    private Long id;

    @JsonAlias({"variantName", "variant_name", "name"})
    private String variantName;

    @JsonAlias({"packagingItemId", "packaging_item_id"})
    private Long packagingItemId;

    private String packagingItemName;

    @JsonAlias({"packagingCost", "packaging_cost"})
    private Double packagingCost;

    @JsonAlias({"packagings", "linkedPackagings", "packagingList", "linked_packagings"})
    private List<LinkedPackagingDto> packagings;

    private List<LinkedIngredientDto> ingredients;

    @JsonAlias({"linkedRecipes", "recipes", "linked_recipes"})
    private List<LinkedRecipeDto> linkedRecipes;

    @JsonAlias({"channelPrices", "channel_prices", "prices", "platformPrices"})
    private List<ChannelPriceDto> channelPrices;
}
