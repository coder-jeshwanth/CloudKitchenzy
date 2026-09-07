package com.kitchen.backend.dto;

import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;

@Data
@NoArgsConstructor
@AllArgsConstructor
@Builder
public class OrderItemDto {
    private Long id;
    private Long foodItemId;
    private String foodItemName;
    private Long variantId;
    private String variantName;
    private String imageUrl;
    private String foodType;
    private Integer quantity;
    private Double unitPrice;
    private Double totalPrice;
    private Double profitAmount;
}