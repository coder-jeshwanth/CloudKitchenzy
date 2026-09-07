package com.kitchen.backend.entity;

import jakarta.persistence.*;
import lombok.*;
import org.hibernate.annotations.CreationTimestamp;

import java.time.LocalDateTime;

@Entity
@Table(name = "food_item_channel_prices")
@Data
@NoArgsConstructor
@AllArgsConstructor
@Builder
public class FoodItemChannelPrice {
    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "food_item_id", nullable = false)
    private FoodItem foodItem;

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "variant_id")
    private FoodItemVariant variant;

    @Column(name = "channel_name", nullable = false)
    private String channelName;

    @Column(nullable = false)
    private Double price;

    @Column(name = "commission_percentage")
    private Double commissionPercentage;

    @Column(name = "profit_amount")
    private Double profitAmount;

    @CreationTimestamp
    @Column(name = "created_at", nullable = false, updatable = false)
    private LocalDateTime createdAt;
}
