package com.kitchen.backend.dto;

import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;

@Data
@NoArgsConstructor
@AllArgsConstructor
@Builder
public class PackagingAddRequest {
    private String name;
    private Double unitSize;
    private String unitType;
    private Double totalPrice;
    private Double pricePerPiece;
    private String isCustomDate;
    private String timestamp;
    private Double stockReminder;
    private Boolean isCover;
}
