package com.kitchen.backend.entity;

import jakarta.persistence.*;
import lombok.*;
import java.time.LocalDateTime;

@Entity
@Table(name = "packaging_items")
@Data
@NoArgsConstructor
@AllArgsConstructor
@Builder
public class PackagingItem {
    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(name = "kitchen_id")
    private Long kitchenId;

    @Column(nullable = false)
    private String name;

    @Column(name = "unit_size")
    private Double unitSize;

    @Column(name = "unit_type")
    private String unitType;

    @Column(name = "total_price")
    private Double totalPrice;

    @Column(name = "price_per_piece")
    private Double pricePerPiece;

    @Column(name = "current_stock")
    private Double currentStock;

    @Column(name = "stock_reminder")
    private Double stockReminder;

    @Column(name = "alarm_dismissed")
    @Builder.Default
    private Boolean alarmDismissed = false;

    @Column(name = "total_purchased")
    private Double totalPurchased;

    @Column(name = "total_used")
    private Double totalUsed;

    @Column(name = "is_active", nullable = false)
    @Builder.Default
    private Boolean isActive = true;

    @Column(name = "is_cover")
    @Builder.Default
    private Boolean isCover = false;

    @Column(name = "image_url")
    private String imageUrl;

    @Column(name = "created_at", updatable = false)
    private LocalDateTime createdAt;

    @Column(name = "updated_at")
    private LocalDateTime updatedAt;

    @PrePersist
    protected void onCreate() {
        if (createdAt == null) {
            createdAt = LocalDateTime.now();
        }
        if (updatedAt == null) {
            updatedAt = LocalDateTime.now();
        }
        if (isActive == null) {
            isActive = true;
        }
        if (isCover == null) {
            isCover = false;
        }
        if (alarmDismissed == null) {
            alarmDismissed = false;
        }
        if (totalPurchased == null) {
            totalPurchased = unitSize != null ? unitSize : 0.0;
        }
        if (currentStock == null) {
            currentStock = totalPurchased;
        }
        if (totalUsed == null) {
            totalUsed = 0.0;
        }
    }

    @PreUpdate
    protected void onUpdate() {
        if (updatedAt == null) {
            updatedAt = LocalDateTime.now();
        }
    }
}
