package com.kitchen.backend.entity;

import jakarta.persistence.*;
import lombok.*;

import java.time.LocalDateTime;

@Entity
@Table(name = "recipe_transactions")
@Data
@NoArgsConstructor
@AllArgsConstructor
@Builder
public class RecipeTransaction {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(name = "kitchen_id", nullable = false)
    private Long kitchenId;

    @Column(name = "recipe_id", nullable = false)
    private Long recipeId;

    @Column(name = "recipe_name")
    private String recipeName;

    @Column(name = "transaction_type", nullable = false)
    private String transactionType; // "SOLD" or "WASTAGE"

    @Column(name = "units", nullable = false)
    @Builder.Default
    private Double units = 0.0;

    @Column(name = "amount", nullable = false)
    @Builder.Default
    private Double amount = 0.0;

    @Column(name = "order_id")
    private Long orderId;

    @Column(name = "order_number")
    private String orderNumber;

    @Column(name = "notes")
    private String notes;

    @Column(name = "unit")
    private String unit;

    @Column(name = "timestamp", nullable = false)
    private LocalDateTime timestamp;

    @PrePersist
    protected void onCreate() {
        if (timestamp == null) {
            timestamp = LocalDateTime.now();
        }
        if (units == null) {
            units = 0.0;
        }
        if (amount == null) {
            amount = 0.0;
        }
    }
}
