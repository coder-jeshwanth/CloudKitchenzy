package com.kitchen.backend.dto;

import jakarta.validation.constraints.NotEmpty;
import jakarta.validation.constraints.NotNull;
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
public class OrderCreateRequest {
    @NotNull(message = "Order mode is required")
    private String orderMode; // "Offline", "Zomato", "Swiggy", "Ownly", etc.

    private String externalOrderId;
    private String status;

    private LocalDateTime createdAt;

    private String customerName;
    private String customerPhone;
    private String customerAddress;
    private String notes;

    private Double deliveryCharge;
    private Double restaurantDeliveryCharge;

    @NotNull(message = "Subtotal is required")
    private Double subtotal;

    private Double tax;
    private Double discount;

    @NotNull(message = "Total amount is required")
    private Double totalAmount;

    private Double totalProfit;

    private Long coverPackagingId;
    private String coverPackagingName;
    private Double coverPackagingPrice;
    private List<OrderCoverDto> coverItems;

    @NotEmpty(message = "Order must contain at least one item")
    private List<OrderItemDto> items;
}