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
public class LinkedPackagingDto {
    @JsonAlias({"packagingItemId", "packaging_item_id", "id"})
    private Long packagingItemId;

    private String packagingItemName;
    private String unitType;
    private Double quantity;
    private Double pricePerPiece;
    private Double cost;
}
