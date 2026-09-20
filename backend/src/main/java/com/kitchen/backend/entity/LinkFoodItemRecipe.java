package com.kitchen.backend.entity;

import jakarta.persistence.*;
import lombok.*;

@Entity
@Table(name = "link_food_item_recipes")
@Data
@NoArgsConstructor
@AllArgsConstructor
@Builder
public class LinkFoodItemRecipe {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "food_item_id", nullable = false)
    private FoodItem foodItem;

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "recipe_id", nullable = false)
    private Recipe recipe;

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "variant_id", nullable = true)
    private FoodItemVariant variant;

    @Column(name = "recipe_units", nullable = false)
    @Builder.Default
    private Double recipeUnits = 1.0;

    @Column(name = "unit")
    private String unit;

    @Column(name = "cost")
    @Builder.Default
    private Double cost = 0.0;
}
