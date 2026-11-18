package com.kitchen.backend.controller;

import com.kitchen.backend.dto.*;
import com.kitchen.backend.service.InvestService;
import jakarta.validation.Valid;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

import java.util.List;

@RestController
@RequestMapping("/api/admin/invest")
public class InvestController {

    @Autowired
    private InvestService investService;

    // -------------------------------------------------------------
    // PARTNER ENDPOINTS
    // -------------------------------------------------------------
    @PostMapping({"/partners/create", "/partners"})
    public ResponseEntity<InvestPartnerResponse> createPartner(@Valid @RequestBody InvestPartnerRequest request) {
        return ResponseEntity.ok(investService.createPartner(request));
    }

    @GetMapping({"/partners/all", "/partners"})
    public ResponseEntity<List<InvestPartnerResponse>> getAllPartners() {
        return ResponseEntity.ok(investService.getAllPartners());
    }

    @GetMapping("/partners/{id}")
    public ResponseEntity<InvestPartnerResponse> getPartnerById(@PathVariable Long id) {
        return ResponseEntity.ok(investService.getPartnerById(id));
    }

    @PutMapping("/partners/{id}")
    public ResponseEntity<InvestPartnerResponse> updatePartner(
            @PathVariable Long id,
            @Valid @RequestBody InvestPartnerRequest request) {
        return ResponseEntity.ok(investService.updatePartner(id, request));
    }

    @DeleteMapping("/partners/{id}")
    public ResponseEntity<ApiResponse> deletePartner(@PathVariable Long id) {
        return ResponseEntity.ok(investService.deletePartner(id));
    }

    // -------------------------------------------------------------
    // INVESTMENT PLAN ENDPOINTS
    // -------------------------------------------------------------
    @PostMapping({"/plans/create", "/plans"})
    public ResponseEntity<InvestmentPlanResponse> createPlan(@Valid @RequestBody InvestmentPlanRequest request) {
        return ResponseEntity.ok(investService.createPlan(request));
    }

    @GetMapping({"/plans/all", "/plans"})
    public ResponseEntity<List<InvestmentPlanResponse>> getAllPlans() {
        return ResponseEntity.ok(investService.getAllPlans());
    }

    @GetMapping("/plans/{id}")
    public ResponseEntity<InvestmentPlanResponse> getPlanById(@PathVariable Long id) {
        return ResponseEntity.ok(investService.getPlanById(id));
    }

    @PutMapping("/plans/{id}")
    public ResponseEntity<InvestmentPlanResponse> updatePlan(
            @PathVariable Long id,
            @RequestBody InvestmentPlanRequest request) {
        return ResponseEntity.ok(investService.updatePlan(id, request));
    }

    @DeleteMapping("/plans/{id}")
    public ResponseEntity<ApiResponse> deletePlan(@PathVariable Long id) {
        return ResponseEntity.ok(investService.deletePlan(id));
    }

    // -------------------------------------------------------------
    // STOCK OWNERSHIP LEDGER ENDPOINTS
    // -------------------------------------------------------------
    @PostMapping({"/ownership/create", "/ownership"})
    public ResponseEntity<InvestStockOwnershipResponse> createStockOwnership(
            @Valid @RequestBody InvestStockOwnershipRequest request) {
        return ResponseEntity.ok(investService.createStockOwnership(request));
    }

    @PostMapping("/ownership/batch")
    public ResponseEntity<List<InvestStockOwnershipResponse>> createStockOwnershipBatch(
            @RequestBody List<InvestStockOwnershipRequest> requests) {
        return ResponseEntity.ok(investService.createStockOwnershipBatch(requests));
    }

    @GetMapping({"/ownership/all", "/ownership"})
    public ResponseEntity<List<InvestStockOwnershipResponse>> getAllStockOwnership() {
        return ResponseEntity.ok(investService.getAllStockOwnership());
    }

    @GetMapping("/ownership/partner/{partnerId}")
    public ResponseEntity<List<InvestStockOwnershipResponse>> getStockOwnershipByPartnerId(
            @PathVariable Long partnerId) {
        return ResponseEntity.ok(investService.getStockOwnershipByPartnerId(partnerId));
    }

    @DeleteMapping("/ownership/{id}")
    public ResponseEntity<ApiResponse> deleteStockOwnership(@PathVariable Long id) {
        return ResponseEntity.ok(investService.deleteStockOwnership(id));
    }

    // -------------------------------------------------------------
    // FOOD ITEMS FOR INVEST ENDPOINT
    // -------------------------------------------------------------
    @GetMapping({"/food-items", "/foodItems"})
    public ResponseEntity<List<FoodItemResponse>> getFoodItemsForInvest() {
        return ResponseEntity.ok(investService.getFoodItemsForInvest());
    }

    // -------------------------------------------------------------
    // ORDERS FOR INVEST / INVESTMENT PLAN ENDPOINTS
    // -------------------------------------------------------------
    @GetMapping({"/orders", "/orders/all"})
    public ResponseEntity<List<OrderResponse>> getOrdersForInvest(
            @RequestParam(required = false) Long planId,
            @RequestParam(required = false) Long foodItemId) {
        return ResponseEntity.ok(investService.getOrdersForInvest(planId, foodItemId));
    }

    @GetMapping("/plans/{id}/orders")
    public ResponseEntity<List<OrderResponse>> getOrdersForPlan(@PathVariable Long id) {
        return ResponseEntity.ok(investService.getOrdersForPlan(id));
    }

    // -------------------------------------------------------------
    // PARTNER PAYMENT ENDPOINTS (PAY TO PARTNER)
    // -------------------------------------------------------------
    @PostMapping({"/payments/create", "/payments"})
    public ResponseEntity<InvestPartnerPaymentResponse> createPartnerPayment(
            @Valid @RequestBody InvestPartnerPaymentRequest request) {
        return ResponseEntity.ok(investService.createPartnerPayment(request));
    }

    @GetMapping({"/payments/all", "/payments"})
    public ResponseEntity<List<InvestPartnerPaymentResponse>> getAllPartnerPayments() {
        return ResponseEntity.ok(investService.getAllPartnerPayments());
    }

    @GetMapping("/payments/plan/{planId}")
    public ResponseEntity<List<InvestPartnerPaymentResponse>> getPartnerPaymentsByPlanId(
            @PathVariable Long planId) {
        return ResponseEntity.ok(investService.getPartnerPaymentsByPlanId(planId));
    }

    @DeleteMapping("/payments/{id}")
    public ResponseEntity<ApiResponse> deletePartnerPayment(@PathVariable Long id) {
        return ResponseEntity.ok(investService.deletePartnerPayment(id));
    }
}
