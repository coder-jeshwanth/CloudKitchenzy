package com.kitchen.backend.entity;

import jakarta.persistence.*;
import lombok.*;
import java.time.LocalDateTime;

@Entity
@Table(name = "invest_stock_ownership")
@Data
@NoArgsConstructor
@AllArgsConstructor
@Builder
public class InvestStockOwnership {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(name = "kitchen_id", nullable = false)
    private Long kitchenId;

    @Column(name = "partner_id", nullable = false)
    private Long partnerId;

    @Column(name = "partner_name", nullable = false)
    private String partnerName;

    @Column(name = "plan_id")
    private Long planId;

    @Column(name = "item_type", nullable = false)
    private String itemType; // "inventory" | "packaging"

    @Column(name = "item_id", nullable = false)
    private Long itemId;

    @Column(name = "item_name", nullable = false)
    private String itemName;

    @Column(nullable = false)
    private Double quantity;

    private String unit;

    @Column(nullable = false)
    private Double amount;

    @Column(nullable = false)
    private LocalDateTime timestamp;

    @Column(name = "created_at", nullable = false, updatable = false)
    private LocalDateTime createdAt;

    @PrePersist
    protected void onCreate() {
        if (timestamp == null) {
            timestamp = LocalDateTime.now();
        }
        if (createdAt == null) {
            createdAt = LocalDateTime.now();
        }
    }
}
