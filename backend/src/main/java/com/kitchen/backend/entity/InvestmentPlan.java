package com.kitchen.backend.entity;

import jakarta.persistence.*;
import lombok.*;
import java.time.LocalDateTime;
import java.util.ArrayList;
import java.util.List;

@Entity
@Table(name = "investment_plans")
@Data
@NoArgsConstructor
@AllArgsConstructor
@Builder
public class InvestmentPlan {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(name = "kitchen_id", nullable = false)
    private Long kitchenId;

    @Column(name = "partner_id", nullable = false)
    private Long partnerId;

    @Column(name = "partner_name", nullable = false)
    private String partnerName;

    @Column(name = "plan_title", nullable = false)
    private String planTitle;

    @Column(name = "investment_mode", nullable = false)
    private String investmentMode; // "food_item" | "inventory_packaging"

    @ElementCollection(fetch = FetchType.LAZY)
    @CollectionTable(name = "investment_plan_category_ids", joinColumns = @JoinColumn(name = "plan_id"))
    @Column(name = "category_id")
    @Builder.Default
    private List<Long> selectedCategoryIds = new ArrayList<>();

    @ElementCollection(fetch = FetchType.LAZY)
    @CollectionTable(name = "investment_plan_food_item_ids", joinColumns = @JoinColumn(name = "plan_id"))
    @Column(name = "food_item_id")
    @Builder.Default
    private List<Long> selectedFoodItemIds = new ArrayList<>();

    @ElementCollection(fetch = FetchType.LAZY)
    @CollectionTable(name = "investment_plan_variant_keys", joinColumns = @JoinColumn(name = "plan_id"))
    @Column(name = "variant_key")
    @Builder.Default
    private List<String> selectedVariantKeys = new ArrayList<>();

    @ElementCollection(fetch = FetchType.LAZY)
    @CollectionTable(name = "investment_plan_variant_names", joinColumns = @JoinColumn(name = "plan_id"))
    @Column(name = "variant_name")
    @Builder.Default
    private List<String> selectedVariantNames = new ArrayList<>();

    @ElementCollection(fetch = FetchType.LAZY)
    @CollectionTable(name = "investment_plan_item_names", joinColumns = @JoinColumn(name = "plan_id"))
    @Column(name = "item_name")
    @Builder.Default
    private List<String> selectedItemNames = new ArrayList<>();

    @Column(name = "target_plates", nullable = false)
    private Integer targetPlates;

    @Column(name = "total_investment", nullable = false)
    private Double totalInvestment;

    @Column(name = "projected_revenue", nullable = false)
    private Double projectedRevenue;

    @Column(name = "target_profit", nullable = false)
    private Double targetProfit;

    @Column(name = "roi_percentage", nullable = false)
    private Double roiPercentage;

    @Column(name = "estimated_days", nullable = false)
    private Integer estimatedDays;

    @Column(name = "daily_sales_velocity", nullable = false)
    private Double dailySalesVelocity;

    @OneToMany(mappedBy = "plan", cascade = CascadeType.ALL, orphanRemoval = true, fetch = FetchType.LAZY)
    @Builder.Default
    private List<InvestmentPlanIngredient> ingredients = new ArrayList<>();

    @OneToMany(mappedBy = "plan", cascade = CascadeType.ALL, orphanRemoval = true, fetch = FetchType.LAZY)
    @Builder.Default
    private List<InvestmentPlanPackaging> packagings = new ArrayList<>();

    @Column(name = "stock_funded", nullable = false)
    @Builder.Default
    private Boolean stockFunded = true;

    @Column(name = "stock_funded_at")
    private LocalDateTime stockFundedAt;

    @Column(name = "inventory_already_in_db")
    private Boolean inventoryAlreadyInDb;

    @Column(name = "inventory_added_date")
    private String inventoryAddedDate;

    @Column(name = "packaging_already_in_db")
    private Boolean packagingAlreadyInDb;

    @Column(name = "packaging_added_date")
    private String packagingAddedDate;

    @Column(name = "amount_received")
    private Double amountReceived;

    @Column(name = "extra_amount")
    private Double extraAmount;

    @Column(name = "remaining_packaging", length = 1000)
    private String remainingPackaging;

    @Column(nullable = false)
    @Builder.Default
    private String status = "ACTIVE"; // ACTIVE | COMPLETED | PAUSED

    @Column(name = "created_at", nullable = false, updatable = false)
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
        if (investmentMode == null || investmentMode.isBlank()) {
            investmentMode = "food_item";
        }
        if (status == null || status.isBlank()) {
            status = "ACTIVE";
        }
        if (stockFunded == null) {
            stockFunded = true;
        }
    }

    @PreUpdate
    protected void onUpdate() {
        updatedAt = LocalDateTime.now();
    }
}
