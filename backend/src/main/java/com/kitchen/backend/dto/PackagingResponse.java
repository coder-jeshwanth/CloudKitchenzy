package com.kitchen.backend.dto;

import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;

import java.time.LocalDateTime;

@Data
@NoArgsConstructor
@AllArgsConstructor
@Builder
public class PackagingResponse {
    private Long id;
    private String name;
    private Double unitSize;
    private String unitType;
    private Double totalPrice;
    private Double pricePerPiece;
    private Double currentStock;
    private Double totalPurchased;
    private Double totalUsed;
    private Boolean isActive;
    private String imageUrl;
    private LocalDateTime createdAt;
    private Double prevPricePerPiece;
    private Double priceDiff;
    private Double pricePercentChange;
    private String priceTrend;
    private Double stockReminder;
    private Boolean alarmDismissed;
    private Boolean isCover;
}
