package com.kitchen.backend.entity;

import com.fasterxml.jackson.annotation.JsonIgnore;
import jakarta.persistence.*;
import lombok.*;

@Entity
@Table(name = "recipe_variants")
@Data
@NoArgsConstructor
@AllArgsConstructor
@Builder
public class RecipeVariant {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "recipe_id", nullable = false)
    @JsonIgnore
    @ToString.Exclude
    @EqualsAndHashCode.Exclude
    private Recipe recipe;

    @Column(name = "variant_name", nullable = false)
    private String variantName;

    @Column(name = "recipe_units")
    @Builder.Default
    private Double recipeUnits = 1.0;

    @Column(name = "variant_cost")
    @Builder.Default
    private Double variantCost = 0.0;

    @Column(name = "selling_price")
    private Double sellingPrice;
}
