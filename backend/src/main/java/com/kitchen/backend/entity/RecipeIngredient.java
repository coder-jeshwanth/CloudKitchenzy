package com.kitchen.backend.entity;

import com.fasterxml.jackson.annotation.JsonIgnore;
import jakarta.persistence.*;
import lombok.*;

@Entity
@Table(name = "recipe_ingredients")
@Data
@NoArgsConstructor
@AllArgsConstructor
@Builder
public class RecipeIngredient {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "recipe_id", nullable = false)
    @JsonIgnore
    @ToString.Exclude
    @EqualsAndHashCode.Exclude
    private Recipe recipe;

    @Column(name = "inventory_item_id")
    private Long inventoryItemId;

    @Column(name = "ingredient_name", nullable = false)
    private String ingredientName;

    @Column(name = "starting_stock")
    @Builder.Default
    private Double startingStock = 0.0;

    @Column(name = "remaining_stock")
    @Builder.Default
    private Double remainingStock = 0.0;

    @Column(name = "consumed_units")
    @Builder.Default
    private Double consumedUnits = 0.0;

    @Column(name = "unit")
    private String unit;

    @Column(name = "cost_per_unit")
    @Builder.Default
    private Double costPerUnit = 0.0;

    @Column(name = "subtotal_cost")
    @Builder.Default
    private Double subtotalCost = 0.0;
}
