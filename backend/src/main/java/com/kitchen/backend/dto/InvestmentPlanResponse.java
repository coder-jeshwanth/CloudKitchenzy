package com.kitchen.backend.dto;

import lombok.*;

import java.time.LocalDateTime;
import java.util.List;

@Data
@NoArgsConstructor
@AllArgsConstructor
@Builder
public class InvestmentPlanResponse {
    private Long id;
    private Long kitchenId;
    private Long partnerId;
    private String partnerName;
    private String partnerPhoto;
    private String planTitle;
    private String investmentMode;
    private List<Long> selectedCategoryIds;
    private List<Long> selectedFoodItemIds;
    private List<String> selectedVariantKeys;
    private List<String> selectedVariantNames;
    private List<String> selectedItemNames;
    private Integer targetPlates;
    private Double totalInvestment;
    private Double projectedRevenue;
    private Double targetProfit;
    private Double roiPercentage;
    private Integer estimatedDays;
    private Double dailySalesVelocity;
    private List<InvestmentPlanIngredientDto> ingredients;
    private List<InvestmentPlanPackagingDto> packagings;
    private Boolean stockFunded;
    private LocalDateTime stockFundedAt;
    private Boolean inventoryAlreadyInDb;
    private String inventoryAddedDate;
    private Boolean packagingAlreadyInDb;
    private String packagingAddedDate;
    private String status;
    private Double amountReceived;
    private Double extraAmount;
    private String remainingPackaging;
    private LocalDateTime createdAt;
    private LocalDateTime updatedAt;
    private List<InvestStockOwnershipResponse> ownershipRecords;
}
