package com.kitchen.backend.entity;

import jakarta.persistence.*;
import lombok.*;

import java.time.LocalDateTime;
import java.util.ArrayList;
import java.util.List;

@Entity
@Table(name = "recipes")
@Data
@NoArgsConstructor
@AllArgsConstructor
@Builder
public class Recipe {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(name = "kitchen_id", nullable = false)
    private Long kitchenId;

    @Column(nullable = false)
    private String name;

    @Column(columnDefinition = "TEXT")
    private String description;

    @Column(name = "image_url")
    private String imageUrl;

    @Column(name = "total_cost")
    @Builder.Default
    private Double totalCost = 0.0;

    @Column(name = "yield_volume")
    @Builder.Default
    private Double yieldVolume = 1.0;

    @Column(name = "unit")
    @Builder.Default
    private String unit = "Litre";

    @Column(name = "current_stock")
    @Builder.Default
    private Double currentStock = 0.0;

    @Column(name = "cost_per_unit")
    @Builder.Default
    private Double costPerUnit = 0.0;

    @Column(name = "is_active", nullable = false)
    @Builder.Default
    private Boolean isActive = true;

    @OneToMany(mappedBy = "recipe", cascade = CascadeType.ALL, orphanRemoval = true, fetch = FetchType.LAZY)
    @Builder.Default
    private List<RecipeIngredient> ingredients = new ArrayList<>();

    @OneToMany(mappedBy = "recipe", cascade = CascadeType.ALL, orphanRemoval = true, fetch = FetchType.LAZY)
    @Builder.Default
    private List<RecipeVariant> variants = new ArrayList<>();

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
        if (totalCost == null) {
            totalCost = 0.0;
        }
        if (yieldVolume == null || yieldVolume <= 0) {
            yieldVolume = 1.0;
        }
        if (unit == null || unit.trim().isEmpty()) {
            unit = "Litre";
        }
        if (currentStock == null) {
            currentStock = yieldVolume;
        }
        costPerUnit = Math.round((totalCost / yieldVolume) * 100.0) / 100.0;
    }

    @PreUpdate
    protected void onUpdate() {
        updatedAt = LocalDateTime.now();
        if (yieldVolume != null && yieldVolume > 0 && totalCost != null) {
            costPerUnit = Math.round((totalCost / yieldVolume) * 100.0) / 100.0;
        }
    }
}
