package com.kitchen.backend.service;

import com.kitchen.backend.dto.*;

import java.util.List;

public interface InvestService {

    // Partners
    InvestPartnerResponse createPartner(InvestPartnerRequest request);
    List<InvestPartnerResponse> getAllPartners();
    InvestPartnerResponse getPartnerById(Long id);
    InvestPartnerResponse updatePartner(Long id, InvestPartnerRequest request);
    ApiResponse deletePartner(Long id);

    // Plans
    InvestmentPlanResponse createPlan(InvestmentPlanRequest request);
    List<InvestmentPlanResponse> getAllPlans();
    InvestmentPlanResponse getPlanById(Long id);
    InvestmentPlanResponse updatePlan(Long id, InvestmentPlanRequest request);
    ApiResponse deletePlan(Long id);

    // Stock Ownership
    InvestStockOwnershipResponse createStockOwnership(InvestStockOwnershipRequest request);
    List<InvestStockOwnershipResponse> createStockOwnershipBatch(List<InvestStockOwnershipRequest> requests);
    List<InvestStockOwnershipResponse> getAllStockOwnership();
    List<InvestStockOwnershipResponse> getStockOwnershipByPartnerId(Long partnerId);
    ApiResponse deleteStockOwnership(Long id);

    // Food Items for Investment Module
    List<FoodItemResponse> getFoodItemsForInvest();

    // Orders for Invest Module / Investment Plan
    List<OrderResponse> getOrdersForInvest(Long planId, Long foodItemId);
    List<OrderResponse> getOrdersForPlan(Long planId);

    // Partner Payments (Pay to Partner from Received Payouts)
    InvestPartnerPaymentResponse createPartnerPayment(InvestPartnerPaymentRequest request);
    List<InvestPartnerPaymentResponse> getAllPartnerPayments();
    List<InvestPartnerPaymentResponse> getPartnerPaymentsByPlanId(Long planId);
    ApiResponse deletePartnerPayment(Long id);
}
