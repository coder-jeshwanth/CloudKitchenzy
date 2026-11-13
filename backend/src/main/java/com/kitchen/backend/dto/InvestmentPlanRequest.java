package com.kitchen.backend.dto;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import lombok.*;

import java.util.List;

@Data
@NoArgsConstructor
@AllArgsConstructor
@Builder
public class InvestmentPlanRequest {

    @NotNull(message = "Partner ID is required")
    private Long partnerId;

    private String partnerName;

    @NotBlank(message = "Plan title is required")
    private String planTitle;

    private String investmentMode; // "food_item" | "inventory_packaging"

    private List<Long> selectedCategoryIds;

    private List<Long> selectedFoodItemIds;

    private List<String> selectedVariantKeys;

    private List<String> selectedVariantNames;

    private List<String> selectedItemNames;

    private Integer targetPlates;

    @NotNull(message = "Total investment is required")
    private Double totalInvestment;

    private Double projectedRevenue;

    private Double targetProfit;

    private Double roiPercentage;

    private Integer estimatedDays;

    private Double dailySalesVelocity;

    private List<InvestmentPlanIngredientDto> ingredients;

    private List<InvestmentPlanPackagingDto> packagings;

    private Boolean stockFunded;

    private String stockFundedAt;

    private Boolean inventoryAlreadyInDb;

    private String inventoryAddedDate;

    private Boolean packagingAlreadyInDb;

    private String packagingAddedDate;

    private String status;

    private Double amountReceived;

    private Double extraAmount;

    private String remainingPackaging;

    private List<InvestStockOwnershipRequest> ownershipRecords;
}
