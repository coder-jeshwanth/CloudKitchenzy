package com.kitchen.backend.dto;

import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;

@Data
@NoArgsConstructor
@AllArgsConstructor
@Builder
public class PackagingDamageRequest {
    private Long packagingItemId;
    private String name;
    private Double quantity;
    private String unitType;
    private String reason;
    private String isCustomDate;
    private String timestamp;
}