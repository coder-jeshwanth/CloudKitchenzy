package com.kitchen.backend.entity;

import jakarta.persistence.*;
import lombok.*;

@Entity
@Table(name = "condition_markups")
@Data
@NoArgsConstructor
@AllArgsConstructor
@Builder
public class ConditionMarkup {
    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(nullable = false)
    private String name;

    @Column(nullable = false)
    private Double percentage;

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "food_item_id", nullable = false)
    private FoodItem foodItem;
}
