package com.kitchen.backend.entity;

import jakarta.persistence.*;
import lombok.*;
import org.hibernate.annotations.CreationTimestamp;

import java.time.LocalDateTime;

@Entity
@Table(name = "food_item_profit_analyses")
@Data
@NoArgsConstructor
@AllArgsConstructor
@Builder
public class FoodItemProfitAnalysis {
    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "food_item_id", nullable = false)
    private FoodItem foodItem;

    @Column(name = "channel_name", nullable = false)
    private String channelName;

    @Column(name = "average_market_price")
    private Double averageMarketPrice;

    @Column(name = "commission_percentage")
    private Double commissionPercentage;

    @Column(name = "platform_cut")
    private Double platformCut;

    @Column(name = "net_payout")
    private Double netPayout;

    @Column(name = "projected_profit")
    private Double projectedProfit;

    @Column(name = "profit_margin_percentage")
    private Double profitMarginPercentage;

    @CreationTimestamp
    @Column(name = "created_at", nullable = false, updatable = false)
    private LocalDateTime createdAt;
}
