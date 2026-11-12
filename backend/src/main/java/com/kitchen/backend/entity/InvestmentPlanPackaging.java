package com.kitchen.backend.entity;

import jakarta.persistence.*;
import lombok.*;

@Entity
@Table(name = "investment_plan_packagings")
@Data
@NoArgsConstructor
@AllArgsConstructor
@Builder
@ToString(exclude = "plan")
@EqualsAndHashCode(exclude = "plan")
public class InvestmentPlanPackaging {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "plan_id", nullable = false)
    private InvestmentPlan plan;

    @Column(name = "packaging_item_id", nullable = false)
    private Long packagingItemId;

    @Column(nullable = false)
    private String name;

    @Column(name = "quantity_per_plate")
    private Double quantityPerPlate;

    @Column(name = "unit_type")
    private String unitType;

    @Column(name = "price_per_piece")
    private Double pricePerPiece;

    @Column(name = "cost_per_plate")
    private Double costPerPlate;

    @Column(name = "total_required_quantity")
    private Double totalRequiredQuantity;

    @Column(name = "total_estimated_cost")
    private Double totalEstimatedCost;
}
