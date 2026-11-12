package com.kitchen.backend.entity;

import jakarta.persistence.*;
import lombok.*;

@Entity
@Table(name = "investment_plan_ingredients")
@Data
@NoArgsConstructor
@AllArgsConstructor
@Builder
@ToString(exclude = "plan")
@EqualsAndHashCode(exclude = "plan")
public class InvestmentPlanIngredient {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "plan_id", nullable = false)
    private InvestmentPlan plan;

    @Column(name = "inventory_item_id", nullable = false)
    private Long inventoryItemId;

    @Column(name = "inventory_category_id")
    private Long inventoryCategoryId;

    @Column(name = "item_name", nullable = false)
    private String itemName;

    @Column(name = "category_name")
    private String categoryName;

    @Column(name = "volume_per_plate")
    private Double volumePerPlate;

    private String unit;

    @Column(name = "cost_per_unit")
    private Double costPerUnit;

    @Column(name = "std_unit")
    private String stdUnit;

    @Column(name = "cost_per_plate")
    private Double costPerPlate;

    @Column(name = "total_required_volume")
    private Double totalRequiredVolume;

    @Column(name = "total_estimated_cost")
    private Double totalEstimatedCost;
}
