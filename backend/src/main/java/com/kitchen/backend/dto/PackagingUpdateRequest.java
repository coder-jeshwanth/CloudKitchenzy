package com.kitchen.backend.dto;

import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;

@Data
@NoArgsConstructor
@AllArgsConstructor
@Builder
public class PackagingUpdateRequest {
    private String name;
    private Double unitSize;
    private String unitType;
    private Double totalPrice;
    private Double pricePerPiece;
    private Double currentStock;
    private Boolean isActive;
    private Double stockReminder;
    private Boolean alarmDismissed;
    private Boolean isCover;
}
