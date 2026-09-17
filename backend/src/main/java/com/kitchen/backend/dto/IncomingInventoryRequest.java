package com.kitchen.backend.dto;

import com.fasterxml.jackson.annotation.JsonProperty;
import lombok.*;

@Data
@NoArgsConstructor
@AllArgsConstructor
@Builder
public class IncomingInventoryRequest {
    @JsonProperty("is_customDate")
    private String isCustomDate;

    private String timestamp;

    @JsonProperty("Inventory_category_id")
    private Long inventoryCategoryId;

    @JsonProperty("Inventory_Item_id")
    private Long inventoryItemId;

    @JsonProperty("unit_size")
    private Double unitSize;

    @JsonProperty("unit_type")
    private String unitType;


    @JsonProperty("amount")
    private Double amount;

    @JsonProperty("has_expiry")
    private Boolean hasExpiry;

    @JsonProperty("expiry_date")
    private String expiryDate;
}
