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
public class PackagingPurchaseResponse {
    private Long id;
    private Long packagingItemId;
    private String packagingItemName;
    private Double unitSize;
    private String unitType;
    private Double totalPrice;
    private Double pricePerPiece;
    private String imageUrl;
    private LocalDateTime timestamp;
    private LocalDateTime createdAt;
}
