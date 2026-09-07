package com.kitchen.backend.entity;

import jakarta.persistence.*;
import lombok.*;

@Entity
@Table(name = "food_item_variants")
@Data
@NoArgsConstructor
@AllArgsConstructor
@Builder
public class FoodItemVariant {
    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "food_item_id", nullable = false)
    private FoodItem foodItem;

    @Column(name = "variant_name", nullable = false)
    private String variantName;

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "packaging_item_id")
    private PackagingItem packagingItem;

    @Column(name = "packaging_cost")
    private Double packagingCost;
}
