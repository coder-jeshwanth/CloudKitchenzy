package com.kitchen.backend.entity;

import jakarta.persistence.*;
import lombok.*;

import java.time.LocalDateTime;
import java.util.ArrayList;
import java.util.List;

@Entity
@Table(name = "restaurant_orders")
@Data
@NoArgsConstructor
@AllArgsConstructor
@Builder
public class RestaurantOrder {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(name = "kitchen_id")
    private Long kitchenId;

    @Column(name = "order_number", nullable = false, unique = true)
    private String orderNumber;

    @Column(name = "external_order_id")
    private String externalOrderId;

    @Column(name = "order_mode", nullable = false)
    private String orderMode; // "Offline", "Zomato", "Swiggy", "Ownly", etc.

    @Column(name = "status", nullable = false)
    private String status; // "PLACED", "PREPARING", "READY", "COMPLETED", "CANCELLED"

    @Column(name = "subtotal", nullable = false)
    private Double subtotal;

    @Column(name = "tax")
    private Double tax;

    @Column(name = "discount")
    private Double discount;

    @Column(name = "total_amount", nullable = false)
    private Double totalAmount;

    @Column(name = "total_profit")
    private Double totalProfit;

    @Column(name = "notes", columnDefinition = "TEXT")
    private String notes;

    @Column(name = "customer_name")
    private String customerName;

    @Column(name = "customer_phone")
    private String customerPhone;

    @Column(name = "customer_address", columnDefinition = "TEXT")
    private String customerAddress;

    @Column(name = "delivery_charge")
    @Builder.Default
    private Double deliveryCharge = 0.0;

    @Column(name = "restaurant_delivery_charge")
    @Builder.Default
    private Double restaurantDeliveryCharge = 0.0;

    @Column(name = "cover_packaging_id")
    private Long coverPackagingId;

    @Column(name = "cover_packaging_name")
    private String coverPackagingName;

    @Column(name = "cover_packaging_price")
    private Double coverPackagingPrice;

    @Column(name = "cover_items_json", columnDefinition = "TEXT")
    private String coverItemsJson;

    @Column(name = "created_at", nullable = false)
    private LocalDateTime createdAt;

    @Column(name = "updated_at")
    private LocalDateTime updatedAt;

    @OneToMany(mappedBy = "order", cascade = CascadeType.ALL, orphanRemoval = true, fetch = FetchType.EAGER)
    @Builder.Default
    private List<RestaurantOrderItem> orderItems = new ArrayList<>();

    @PrePersist
    protected void onCreate() {
        if (createdAt == null) {
            createdAt = LocalDateTime.now();
        }
        if (updatedAt == null) {
            updatedAt = LocalDateTime.now();
        }
        if (status == null) {
            status = "PLACED";
        }
        if (tax == null) {
            tax = 0.0;
        }
        if (discount == null) {
            discount = 0.0;
        }
        if (totalProfit == null) {
            totalProfit = 0.0;
        }
        if (deliveryCharge == null) {
            deliveryCharge = 0.0;
        }
        if (restaurantDeliveryCharge == null) {
            restaurantDeliveryCharge = 0.0;
        }
    }

    @PreUpdate
    protected void onUpdate() {
        if (updatedAt == null) {
            updatedAt = LocalDateTime.now();
        }
    }
}