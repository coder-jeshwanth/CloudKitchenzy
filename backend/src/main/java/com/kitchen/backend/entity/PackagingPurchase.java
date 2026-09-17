package com.kitchen.backend.entity;

import jakarta.persistence.*;
import lombok.*;
import java.time.LocalDateTime;

@Entity
@Table(name = "packaging_purchases")
@Data
@NoArgsConstructor
@AllArgsConstructor
@Builder
public class PackagingPurchase {
    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(name = "kitchen_id")
    private Long kitchenId;

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "packaging_item_id", nullable = false)
    private PackagingItem packagingItem;

    @Column(name = "unit_size", nullable = false)
    private Double unitSize;

    @Column(name = "unit_type")
    private String unitType;

    @Column(name = "total_price")
    private Double totalPrice;

    @Column(name = "price_per_piece")
    private Double pricePerPiece;

    @Column(name = "image_url")
    private String imageUrl;

    @Column(name = "timestamp", nullable = false)
    private LocalDateTime timestamp;

    @Column(name = "created_at", updatable = false)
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
