package com.kitchen.backend.dto;

import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;

import java.time.LocalDateTime;
import java.util.List;

@Data
@NoArgsConstructor
@AllArgsConstructor
@Builder
public class OrderResponse {
    private Long id;
    private String orderNumber;
    private String externalOrderId;
    private String orderMode;
    private String status;
    private Double subtotal;
    private Double tax;
    private Double discount;
    private Double totalAmount;
    private Double totalProfit;
    private String notes;
    private String customerName;
    private String customerPhone;
    private String customerAddress;
    private Double deliveryCharge;
    private Double restaurantDeliveryCharge;
    private Long coverPackagingId;
    private String coverPackagingName;
    private Double coverPackagingPrice;
    private List<OrderCoverDto> coverItems;
    private LocalDateTime createdAt;
    private LocalDateTime updatedAt;
    private List<OrderItemDto> items;
}