package com.kitchen.backend.entity;

import jakarta.persistence.*;
import lombok.*;

@Entity
@Table(name = "link_food_item_packagings")
@Data
@NoArgsConstructor
@AllArgsConstructor
@Builder
public class LinkFoodItemPackaging {
    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "food_item_id", nullable = false)
    private FoodItem foodItem;

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "packaging_item_id", nullable = false)
    private PackagingItem packagingItem;

    @Column(name = "quantity", nullable = false)
    private Double quantity;

    @Column(name = "cost")
    private Double cost;
}
