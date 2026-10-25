package com.kitchen.backend.entity;

import jakarta.persistence.*;
import lombok.*;

@Entity
@Table(name = "menu_category_linkages")
@Data
@NoArgsConstructor
@AllArgsConstructor
@Builder
public class MenuCategoryLinkage {
    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "food_category_id", nullable = false)
    private FoodCategory foodCategory;

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "food_item_id", nullable = false)
    private FoodItem foodItem;

    @Column(name = "order_number")
    private Integer orderNumber;
}
