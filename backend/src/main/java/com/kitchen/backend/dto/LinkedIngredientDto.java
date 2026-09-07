package com.kitchen.backend.dto;

import com.fasterxml.jackson.annotation.JsonAlias;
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
public class LinkedIngredientDto {
    @JsonAlias({"inventoryItemId", "inventories_items_id", "inventory_item_id"})
    private Long inventoryItemId;

    private String itemName;
    private String categoryName;

    @JsonAlias({"unitSize", "unit_size", "volume"})
    private Double unitSize;

    @JsonAlias({"unitType", "unit_type", "unit"})
    private String unitType;

    private Double amount;
}
