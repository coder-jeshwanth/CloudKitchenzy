package com.kitchen.backend.service.impl;

import com.kitchen.backend.dto.*;
import com.kitchen.backend.entity.*;
import com.kitchen.backend.repository.*;
import com.kitchen.backend.service.InvestService;
import com.kitchen.backend.service.KitchenContextService;
import com.kitchen.backend.service.MenuService;
import com.kitchen.backend.service.OrderService;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;

import java.time.LocalDateTime;
import java.time.format.DateTimeFormatter;
import java.util.*;
import java.util.stream.Collectors;

@Service
public class InvestServiceImpl implements InvestService {

    @Autowired
    private InvestPartnerRepository partnerRepository;

    @Autowired
    private InvestmentPlanRepository planRepository;

    @Autowired
    private InvestStockOwnershipRepository ownershipRepository;

    @Autowired
    private InvestPartnerPaymentRepository partnerPaymentRepository;

    @Autowired
    private MenuService menuService;

    @Autowired
    private KitchenContextService kitchenContextService;

    @Autowired
    private OrderService orderService;

    // -------------------------------------------------------------
    // PARTNERS
    // -------------------------------------------------------------
    @Override
    @Transactional
    public InvestPartnerResponse createPartner(InvestPartnerRequest request) {
        Long kitchenId = kitchenContextService.getCurrentKitchenId();

        InvestPartner partner = InvestPartner.builder()
                .kitchenId(kitchenId)
                .name(request.getName().trim())
                .photo(request.getPhoto())
                .phone(request.getPhone() != null ? request.getPhone().trim() : null)
                .email(request.getEmail() != null ? request.getEmail().trim() : null)
                .notes(request.getNotes() != null ? request.getNotes().trim() : null)
                .build();

        InvestPartner saved = partnerRepository.save(partner);
        return mapToPartnerResponse(saved);
    }

    @Override
    @Transactional(readOnly = true)
    public List<InvestPartnerResponse> getAllPartners() {
        Long kitchenId = kitchenContextService.getCurrentKitchenId();
        return partnerRepository.findByKitchenIdOrderByCreatedAtDescIdDesc(kitchenId).stream()
                .map(this::mapToPartnerResponse)
                .collect(Collectors.toList());
    }

    @Override
    @Transactional(readOnly = true)
    public InvestPartnerResponse getPartnerById(Long id) {
        Long kitchenId = kitchenContextService.getCurrentKitchenId();
        InvestPartner partner = partnerRepository.findByIdAndKitchenId(id, kitchenId)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Partner not found with id: " + id));
        return mapToPartnerResponse(partner);
    }

    @Override
    @Transactional
    public InvestPartnerResponse updatePartner(Long id, InvestPartnerRequest request) {
        Long kitchenId = kitchenContextService.getCurrentKitchenId();
        InvestPartner partner = partnerRepository.findByIdAndKitchenId(id, kitchenId)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Partner not found with id: " + id));

        partner.setName(request.getName().trim());
        if (request.getPhoto() != null) {
            partner.setPhoto(request.getPhoto());
        }
        partner.setPhone(request.getPhone() != null ? request.getPhone().trim() : null);
        partner.setEmail(request.getEmail() != null ? request.getEmail().trim() : null);
        partner.setNotes(request.getNotes() != null ? request.getNotes().trim() : null);

        InvestPartner updated = partnerRepository.save(partner);
        return mapToPartnerResponse(updated);
    }

    @Override
    @Transactional
    public ApiResponse deletePartner(Long id) {
        Long kitchenId = kitchenContextService.getCurrentKitchenId();
        InvestPartner partner = partnerRepository.findByIdAndKitchenId(id, kitchenId)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Partner not found with id: " + id));

        // Cascade delete partner's plans, payments & ownership records
        partnerPaymentRepository.deleteByPartnerIdAndKitchenId(id, kitchenId);
        ownershipRepository.deleteByPartnerIdAndKitchenId(id, kitchenId);
        planRepository.deleteByPartnerIdAndKitchenId(id, kitchenId);
        partnerRepository.delete(partner);

        return new ApiResponse(200, "Partner and associated plans deleted successfully");
    }

    // -------------------------------------------------------------
    // PLANS
    // -------------------------------------------------------------
    @Override
    @Transactional
    public InvestmentPlanResponse createPlan(InvestmentPlanRequest request) {
        Long kitchenId = kitchenContextService.getCurrentKitchenId();

        // Validate partner exists
        InvestPartner partner = partnerRepository.findByIdAndKitchenId(request.getPartnerId(), kitchenId)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Partner not found with id: " + request.getPartnerId()));

        LocalDateTime stockFundedAt = parseDateTimeSafely(request.getStockFundedAt());

        InvestmentPlan plan = InvestmentPlan.builder()
                .kitchenId(kitchenId)
                .partnerId(partner.getId())
                .partnerName(partner.getName())
                .planTitle(request.getPlanTitle().trim())
                .investmentMode(request.getInvestmentMode() != null ? request.getInvestmentMode().trim() : "food_item")
                .selectedCategoryIds(request.getSelectedCategoryIds() != null ? new ArrayList<>(request.getSelectedCategoryIds()) : new ArrayList<>())
                .selectedFoodItemIds(request.getSelectedFoodItemIds() != null ? new ArrayList<>(request.getSelectedFoodItemIds()) : new ArrayList<>())
                .selectedVariantKeys(request.getSelectedVariantKeys() != null ? new ArrayList<>(request.getSelectedVariantKeys()) : new ArrayList<>())
                .selectedVariantNames(request.getSelectedVariantNames() != null ? new ArrayList<>(request.getSelectedVariantNames()) : new ArrayList<>())
                .selectedItemNames(request.getSelectedItemNames() != null ? new ArrayList<>(request.getSelectedItemNames()) : new ArrayList<>())
                .targetPlates(request.getTargetPlates() != null ? request.getTargetPlates() : 1)
                .totalInvestment(request.getTotalInvestment() != null ? request.getTotalInvestment() : 0.0)
                .projectedRevenue(request.getProjectedRevenue() != null ? request.getProjectedRevenue() : 0.0)
                .targetProfit(request.getTargetProfit() != null ? request.getTargetProfit() : 0.0)
                .roiPercentage(request.getRoiPercentage() != null ? request.getRoiPercentage() : 0.0)
                .estimatedDays(request.getEstimatedDays() != null ? request.getEstimatedDays() : 1)
                .dailySalesVelocity(request.getDailySalesVelocity() != null ? request.getDailySalesVelocity() : 1.0)
                .stockFunded(request.getStockFunded() != null ? request.getStockFunded() : true)
                .stockFundedAt(stockFundedAt)
                .inventoryAlreadyInDb(request.getInventoryAlreadyInDb())
                .inventoryAddedDate(request.getInventoryAddedDate())
                .packagingAlreadyInDb(request.getPackagingAlreadyInDb())
                .packagingAddedDate(request.getPackagingAddedDate())
                .status(request.getStatus() != null && !request.getStatus().isBlank() ? request.getStatus().trim() : "ACTIVE")
                .amountReceived(request.getAmountReceived())
                .extraAmount(request.getExtraAmount())
                .remainingPackaging(request.getRemainingPackaging())
                .ingredients(new ArrayList<>())
                .packagings(new ArrayList<>())
                .build();

        // Map ingredients
        if (request.getIngredients() != null) {
            for (InvestmentPlanIngredientDto ingDto : request.getIngredients()) {
                if (ingDto.getInventoryItemId() == null) continue;
                InvestmentPlanIngredient ing = InvestmentPlanIngredient.builder()
                        .plan(plan)
                        .inventoryItemId(ingDto.getInventoryItemId())
                        .inventoryCategoryId(ingDto.getInventoryCategoryId())
                        .itemName(ingDto.getItemName() != null ? ingDto.getItemName() : "Item #" + ingDto.getInventoryItemId())
                        .categoryName(ingDto.getCategoryName())
                        .volumePerPlate(ingDto.getVolumePerPlate())
                        .unit(ingDto.getUnit())
                        .costPerUnit(ingDto.getCostPerUnit())
                        .stdUnit(ingDto.getStdUnit())
                        .costPerPlate(ingDto.getCostPerPlate())
                        .totalRequiredVolume(ingDto.getTotalRequiredVolume())
                        .totalEstimatedCost(ingDto.getTotalEstimatedCost())
                        .build();
                plan.getIngredients().add(ing);
            }
        }

        // Map packaging
        if (request.getPackagings() != null) {
            for (InvestmentPlanPackagingDto pkgDto : request.getPackagings()) {
                if (pkgDto.getPackagingItemId() == null) continue;
                InvestmentPlanPackaging pkg = InvestmentPlanPackaging.builder()
                        .plan(plan)
                        .packagingItemId(pkgDto.getPackagingItemId())
                        .name(pkgDto.getName() != null ? pkgDto.getName() : "Pkg #" + pkgDto.getPackagingItemId())
                        .quantityPerPlate(pkgDto.getQuantityPerPlate())
                        .unitType(pkgDto.getUnitType())
                        .pricePerPiece(pkgDto.getPricePerPiece())
                        .costPerPlate(pkgDto.getCostPerPlate())
                        .totalRequiredQuantity(pkgDto.getTotalRequiredQuantity())
                        .totalEstimatedCost(pkgDto.getTotalEstimatedCost())
                        .build();
                plan.getPackagings().add(pkg);
            }
        }

        InvestmentPlan savedPlan = planRepository.save(plan);

        // Save optional ownership records linked with this plan
        List<InvestStockOwnershipResponse> savedOwnerships = new ArrayList<>();
        if (request.getOwnershipRecords() != null && !request.getOwnershipRecords().isEmpty()) {
            for (InvestStockOwnershipRequest ownReq : request.getOwnershipRecords()) {
                ownReq.setPlanId(savedPlan.getId());
                ownReq.setPartnerId(partner.getId());
                ownReq.setPartnerName(partner.getName());
                savedOwnerships.add(createStockOwnership(ownReq));
            }
        }

        return mapToPlanResponse(savedPlan, partner.getPhoto(), savedOwnerships);
    }

    @Override
    @Transactional(readOnly = true)
    public List<InvestmentPlanResponse> getAllPlans() {
        Long kitchenId = kitchenContextService.getCurrentKitchenId();
        List<InvestmentPlan> plans = planRepository.findByKitchenIdOrderByCreatedAtDescIdDesc(kitchenId);

        // Preload partners for photos
        List<InvestPartner> partners = partnerRepository.findByKitchenIdOrderByCreatedAtDescIdDesc(kitchenId);
        var partnerPhotoMap = partners.stream()
                .filter(p -> p.getPhoto() != null)
                .collect(Collectors.toMap(InvestPartner::getId, InvestPartner::getPhoto, (a, b) -> a));

        return plans.stream()
                .map(p -> mapToPlanResponse(p, partnerPhotoMap.get(p.getPartnerId()), null))
                .collect(Collectors.toList());
    }

    @Override
    @Transactional(readOnly = true)
    public InvestmentPlanResponse getPlanById(Long id) {
        Long kitchenId = kitchenContextService.getCurrentKitchenId();
        InvestmentPlan plan = planRepository.findByIdAndKitchenId(id, kitchenId)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Investment plan not found with id: " + id));

        InvestPartner partner = partnerRepository.findByIdAndKitchenId(plan.getPartnerId(), kitchenId).orElse(null);
        String photo = partner != null ? partner.getPhoto() : null;

        return mapToPlanResponse(plan, photo, null);
    }

    @Override
    @Transactional
    public InvestmentPlanResponse updatePlan(Long id, InvestmentPlanRequest request) {
        Long kitchenId = kitchenContextService.getCurrentKitchenId();
        InvestmentPlan plan = planRepository.findByIdAndKitchenId(id, kitchenId)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Investment plan not found with id: " + id));

        if (request.getPlanTitle() != null && !request.getPlanTitle().isBlank()) {
            plan.setPlanTitle(request.getPlanTitle().trim());
        }
        if (request.getTotalInvestment() != null) {
            plan.setTotalInvestment(request.getTotalInvestment());
        }
        if (request.getProjectedRevenue() != null) {
            plan.setProjectedRevenue(request.getProjectedRevenue());
        }
        if (request.getTargetProfit() != null) {
            plan.setTargetProfit(request.getTargetProfit());
        }
        if (request.getRoiPercentage() != null) {
            plan.setRoiPercentage(request.getRoiPercentage());
        }
        if (request.getEstimatedDays() != null) {
            plan.setEstimatedDays(request.getEstimatedDays());
        }
        if (request.getTargetPlates() != null) {
            plan.setTargetPlates(request.getTargetPlates());
        }
        if (request.getStatus() != null && !request.getStatus().isBlank()) {
            plan.setStatus(request.getStatus().trim());
        }
        if (request.getAmountReceived() != null) {
            plan.setAmountReceived(request.getAmountReceived());
        }
        if (request.getExtraAmount() != null) {
            plan.setExtraAmount(request.getExtraAmount());
        }
        if (request.getRemainingPackaging() != null) {
            plan.setRemainingPackaging(request.getRemainingPackaging());
        }

        InvestmentPlan saved = planRepository.save(plan);
        InvestPartner partner = partnerRepository.findByIdAndKitchenId(saved.getPartnerId(), kitchenId).orElse(null);
        String photo = partner != null ? partner.getPhoto() : null;
        return mapToPlanResponse(saved, photo, null);
    }

    @Override
    @Transactional
    public ApiResponse deletePlan(Long id) {
        Long kitchenId = kitchenContextService.getCurrentKitchenId();
        InvestmentPlan plan = planRepository.findByIdAndKitchenId(id, kitchenId)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Investment plan not found with id: " + id));

        partnerPaymentRepository.deleteByPlanIdAndKitchenId(id, kitchenId);
        ownershipRepository.deleteByPlanIdAndKitchenId(id, kitchenId);
        planRepository.delete(plan);

        return new ApiResponse(200, "Investment plan deleted successfully");
    }

    // -------------------------------------------------------------
    // STOCK OWNERSHIP
    // -------------------------------------------------------------
    @Override
    @Transactional
    public InvestStockOwnershipResponse createStockOwnership(InvestStockOwnershipRequest request) {
        Long kitchenId = kitchenContextService.getCurrentKitchenId();

        LocalDateTime timestamp = parseDateTimeSafely(request.getTimestamp());

        String partnerName = request.getPartnerName();
        if (partnerName == null || partnerName.isBlank()) {
            InvestPartner partner = partnerRepository.findByIdAndKitchenId(request.getPartnerId(), kitchenId).orElse(null);
            partnerName = partner != null ? partner.getName() : "Partner #" + request.getPartnerId();
        }

        InvestStockOwnership ownership = InvestStockOwnership.builder()
                .kitchenId(kitchenId)
                .partnerId(request.getPartnerId())
                .partnerName(partnerName)
                .planId(request.getPlanId())
                .itemType(request.getItemType().trim().toLowerCase())
                .itemId(request.getItemId())
                .itemName(request.getItemName().trim())
                .quantity(request.getQuantity())
                .unit(request.getUnit())
                .amount(request.getAmount())
                .timestamp(timestamp != null ? timestamp : LocalDateTime.now())
                .build();

        InvestStockOwnership saved = ownershipRepository.save(ownership);
        return mapToOwnershipResponse(saved);
    }

    @Override
    @Transactional
    public List<InvestStockOwnershipResponse> createStockOwnershipBatch(List<InvestStockOwnershipRequest> requests) {
        if (requests == null || requests.isEmpty()) {
            return Collections.emptyList();
        }
        return requests.stream()
                .map(this::createStockOwnership)
                .collect(Collectors.toList());
    }

    @Override
    @Transactional(readOnly = true)
    public List<InvestStockOwnershipResponse> getAllStockOwnership() {
        Long kitchenId = kitchenContextService.getCurrentKitchenId();
        return ownershipRepository.findByKitchenIdOrderByTimestampDescIdDesc(kitchenId).stream()
                .map(this::mapToOwnershipResponse)
                .collect(Collectors.toList());
    }

    @Override
    @Transactional(readOnly = true)
    public List<InvestStockOwnershipResponse> getStockOwnershipByPartnerId(Long partnerId) {
        Long kitchenId = kitchenContextService.getCurrentKitchenId();
        return ownershipRepository.findByPartnerIdAndKitchenIdOrderByTimestampDescIdDesc(partnerId, kitchenId).stream()
                .map(this::mapToOwnershipResponse)
                .collect(Collectors.toList());
    }

    @Override
    @Transactional
    public ApiResponse deleteStockOwnership(Long id) {
        Long kitchenId = kitchenContextService.getCurrentKitchenId();
        InvestStockOwnership ownership = ownershipRepository.findByIdAndKitchenId(id, kitchenId)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Stock ownership record not found with id: " + id));

        ownershipRepository.delete(ownership);
        return new ApiResponse(200, "Stock ownership record deleted successfully");
    }

    // -------------------------------------------------------------
    // HELPERS & MAPPERS
    // -------------------------------------------------------------
    private InvestPartnerResponse mapToPartnerResponse(InvestPartner partner) {
        return InvestPartnerResponse.builder()
                .id(partner.getId())
                .kitchenId(partner.getKitchenId())
                .name(partner.getName())
                .photo(partner.getPhoto())
                .phone(partner.getPhone())
                .email(partner.getEmail())
                .notes(partner.getNotes())
                .createdAt(partner.getCreatedAt())
                .updatedAt(partner.getUpdatedAt())
                .build();
    }

    private InvestmentPlanResponse mapToPlanResponse(InvestmentPlan plan, String partnerPhoto, List<InvestStockOwnershipResponse> ownerships) {
        List<InvestmentPlanIngredientDto> ingredients = plan.getIngredients() != null
                ? plan.getIngredients().stream().map(ing -> InvestmentPlanIngredientDto.builder()
                        .inventoryItemId(ing.getInventoryItemId())
                        .inventoryCategoryId(ing.getInventoryCategoryId())
                        .itemName(ing.getItemName())
                        .categoryName(ing.getCategoryName())
                        .volumePerPlate(ing.getVolumePerPlate())
                        .unit(ing.getUnit())
                        .costPerUnit(ing.getCostPerUnit())
                        .stdUnit(ing.getStdUnit())
                        .costPerPlate(ing.getCostPerPlate())
                        .totalRequiredVolume(ing.getTotalRequiredVolume())
                        .totalEstimatedCost(ing.getTotalEstimatedCost())
                        .build()).collect(Collectors.toList())
                : Collections.emptyList();

        List<InvestmentPlanPackagingDto> packagings = plan.getPackagings() != null
                ? plan.getPackagings().stream().map(pkg -> InvestmentPlanPackagingDto.builder()
                        .packagingItemId(pkg.getPackagingItemId())
                        .name(pkg.getName())
                        .quantityPerPlate(pkg.getQuantityPerPlate())
                        .unitType(pkg.getUnitType())
                        .pricePerPiece(pkg.getPricePerPiece())
                        .costPerPlate(pkg.getCostPerPlate())
                        .totalRequiredQuantity(pkg.getTotalRequiredQuantity())
                        .totalEstimatedCost(pkg.getTotalEstimatedCost())
                        .build()).collect(Collectors.toList())
                : Collections.emptyList();

        return InvestmentPlanResponse.builder()
                .id(plan.getId())
                .kitchenId(plan.getKitchenId())
                .partnerId(plan.getPartnerId())
                .partnerName(plan.getPartnerName())
                .partnerPhoto(partnerPhoto)
                .planTitle(plan.getPlanTitle())
                .investmentMode(plan.getInvestmentMode())
                .selectedCategoryIds(plan.getSelectedCategoryIds() != null ? new ArrayList<>(plan.getSelectedCategoryIds()) : Collections.emptyList())
                .selectedFoodItemIds(plan.getSelectedFoodItemIds() != null ? new ArrayList<>(plan.getSelectedFoodItemIds()) : Collections.emptyList())
                .selectedVariantKeys(plan.getSelectedVariantKeys() != null ? new ArrayList<>(plan.getSelectedVariantKeys()) : Collections.emptyList())
                .selectedVariantNames(plan.getSelectedVariantNames() != null ? new ArrayList<>(plan.getSelectedVariantNames()) : Collections.emptyList())
                .selectedItemNames(plan.getSelectedItemNames() != null ? new ArrayList<>(plan.getSelectedItemNames()) : Collections.emptyList())
                .targetPlates(plan.getTargetPlates())
                .totalInvestment(plan.getTotalInvestment())
                .projectedRevenue(plan.getProjectedRevenue())
                .targetProfit(plan.getTargetProfit())
                .roiPercentage(plan.getRoiPercentage())
                .estimatedDays(plan.getEstimatedDays())
                .dailySalesVelocity(plan.getDailySalesVelocity())
                .ingredients(ingredients)
                .packagings(packagings)
                .stockFunded(plan.getStockFunded())
                .stockFundedAt(plan.getStockFundedAt())
                .inventoryAlreadyInDb(plan.getInventoryAlreadyInDb())
                .inventoryAddedDate(plan.getInventoryAddedDate())
                .packagingAlreadyInDb(plan.getPackagingAlreadyInDb())
                .packagingAddedDate(plan.getPackagingAddedDate())
                .status(plan.getStatus())
                .amountReceived(plan.getAmountReceived())
                .extraAmount(plan.getExtraAmount())
                .remainingPackaging(plan.getRemainingPackaging())
                .createdAt(plan.getCreatedAt())
                .updatedAt(plan.getUpdatedAt())
                .ownershipRecords(ownerships)
                .build();
    }

    private InvestStockOwnershipResponse mapToOwnershipResponse(InvestStockOwnership ownership) {
        return InvestStockOwnershipResponse.builder()
                .id(ownership.getId())
                .kitchenId(ownership.getKitchenId())
                .partnerId(ownership.getPartnerId())
                .partnerName(ownership.getPartnerName())
                .planId(ownership.getPlanId())
                .itemType(ownership.getItemType())
                .itemId(ownership.getItemId())
                .itemName(ownership.getItemName())
                .quantity(ownership.getQuantity())
                .unit(ownership.getUnit())
                .amount(ownership.getAmount())
                .timestamp(ownership.getTimestamp())
                .createdAt(ownership.getCreatedAt())
                .build();
    }

    private LocalDateTime parseDateTimeSafely(String str) {
        if (str == null || str.isBlank()) return null;
        try {
            return LocalDateTime.parse(str, DateTimeFormatter.ISO_DATE_TIME);
        } catch (Exception e1) {
            try {
                String normalized = str.trim().replace(" ", "T");
                return LocalDateTime.parse(normalized, DateTimeFormatter.ISO_LOCAL_DATE_TIME);
            } catch (Exception e2) {
                return null;
            }
        }
    }

    @Override
    @Transactional(readOnly = true)
    public List<FoodItemResponse> getFoodItemsForInvest() {
        return menuService.getAllFoodItems();
    }

    @Override
    @Transactional(readOnly = true)
    public List<OrderResponse> getOrdersForPlan(Long planId) {
        return getOrdersForInvest(planId, null);
    }

    @Override
    @Transactional(readOnly = true)
    public List<OrderResponse> getOrdersForInvest(Long planId, Long foodItemId) {
        Long kitchenId = kitchenContextService.getCurrentKitchenId();
        if (kitchenId == null) {
            kitchenId = 1L;
        }

        // Fetch all non-cancelled orders for this kitchen from all time
        List<OrderResponse> allOrders = orderService.getAllOrders("ALL", null);
        if (allOrders == null || allOrders.isEmpty()) {
            return Collections.emptyList();
        }

        // Filter out cancelled or void orders
        List<OrderResponse> activeOrders = allOrders.stream()
                .filter(o -> {
                    String st = o.getStatus();
                    return st == null || (!"CANCELLED".equalsIgnoreCase(st) && !"VOID".equalsIgnoreCase(st));
                })
                .collect(Collectors.toList());

        // 1. If foodItemId is directly provided
        if (foodItemId != null) {
            return activeOrders.stream()
                    .filter(order -> order.getItems() != null && order.getItems().stream()
                            .anyMatch(item -> foodItemId.equals(item.getFoodItemId())))
                    .collect(Collectors.toList());
        }

        // 2. If planId is provided, filter specifically for this plan's food items
        if (planId != null) {
            InvestmentPlan plan = planRepository.findByIdAndKitchenId(planId, kitchenId)
                    .orElseGet(() -> planRepository.findById(planId).orElse(null));
            if (plan != null) {
                Set<Long> targetItemIds = new HashSet<>(
                        plan.getSelectedFoodItemIds() != null ? plan.getSelectedFoodItemIds() : Collections.emptyList());
                Set<String> targetNames = new HashSet<>();
                if (plan.getSelectedItemNames() != null) {
                    for (String name : plan.getSelectedItemNames()) {
                        if (name != null && !name.isBlank()) {
                            targetNames.add(name.trim().toLowerCase());
                            String withoutParen = name.replaceAll("\\s*\\([^)]*\\)", "").trim().toLowerCase();
                            if (!withoutParen.isBlank()) {
                                targetNames.add(withoutParen);
                            }
                        }
                    }
                }
                String titleLower = plan.getPlanTitle() != null ? plan.getPlanTitle().trim().toLowerCase() : "";
                String titleBase = titleLower;
                if (titleBase.contains("(")) {
                    titleBase = titleBase.substring(0, titleBase.indexOf('(')).trim();
                }
                if (titleBase.contains("+")) {
                    titleBase = titleBase.substring(0, titleBase.indexOf('+')).trim();
                }
                final String finalTitleBase = titleBase;

                return activeOrders.stream()
                        .filter(order -> {
                            if (order.getItems() == null || order.getItems().isEmpty()) {
                                return false;
                            }
                            return order.getItems().stream().anyMatch(item -> {
                                Long itemFiId = item.getFoodItemId();
                                if (itemFiId != null && targetItemIds.contains(itemFiId)) {
                                    return true;
                                }
                                String itName = item.getFoodItemName();
                                if (itName != null && !itName.isBlank()) {
                                    String itNameLower = itName.trim().toLowerCase();
                                    if (targetNames.contains(itNameLower)) {
                                        return true;
                                    }
                                    for (String tn : targetNames) {
                                        if (tn.startsWith(itNameLower) || itNameLower.startsWith(tn) || tn.contains(itNameLower) || itNameLower.contains(tn)) {
                                            return true;
                                        }
                                    }
                                    if (!titleLower.isBlank() && (titleLower.contains(itNameLower) || itNameLower.contains(titleLower))) {
                                        return true;
                                    }
                                    if (!finalTitleBase.isBlank() && (finalTitleBase.contains(itNameLower) || itNameLower.contains(finalTitleBase))) {
                                        return true;
                                    }
                                }
                                return false;
                            });
                        })
                        .collect(Collectors.toList());
            }
        }

        // 3. If neither planId nor foodItemId specified, return all active orders for the invest module
        return activeOrders;
    }

    // -------------------------------------------------------------
    // PARTNER PAYMENTS (PAY TO PARTNER FROM RECEIVED PAYOUTS)
    // -------------------------------------------------------------
    @Override
    @Transactional
    public InvestPartnerPaymentResponse createPartnerPayment(InvestPartnerPaymentRequest request) {
        Long kitchenId = kitchenContextService.getCurrentKitchenId();

        if (request.getAmountPaid() == null || request.getAmountPaid() <= 0) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Payment amount must be greater than zero");
        }

        String partnerName = request.getPartnerName();
        if (partnerName == null || partnerName.isBlank()) {
            InvestPartner partner = partnerRepository.findByIdAndKitchenId(request.getPartnerId(), kitchenId).orElse(null);
            partnerName = partner != null ? partner.getName() : "Partner #" + request.getPartnerId();
        }

        LocalDateTime paidAt = parseDateTimeSafely(request.getPaidAt());

        InvestPartnerPayment payment = InvestPartnerPayment.builder()
                .kitchenId(kitchenId)
                .planId(request.getPlanId())
                .partnerId(request.getPartnerId())
                .partnerName(partnerName.trim())
                .orderId(request.getOrderId())
                .orderNumber(request.getOrderNumber() != null ? request.getOrderNumber().trim() : null)
                .payoutId(request.getPayoutId())
                .orderInvestmentAmount(request.getOrderInvestmentAmount())
                .amountPaid(request.getAmountPaid())
                .notes(request.getNotes() != null ? request.getNotes().trim() : null)
                .paidAt(paidAt != null ? paidAt : LocalDateTime.now())
                .build();

        InvestPartnerPayment saved = partnerPaymentRepository.save(payment);
        return mapToPartnerPaymentResponse(saved);
    }

    @Override
    @Transactional(readOnly = true)
    public List<InvestPartnerPaymentResponse> getAllPartnerPayments() {
        Long kitchenId = kitchenContextService.getCurrentKitchenId();
        return partnerPaymentRepository.findByKitchenIdOrderByPaidAtDescIdDesc(kitchenId).stream()
                .map(this::mapToPartnerPaymentResponse)
                .collect(Collectors.toList());
    }

    @Override
    @Transactional(readOnly = true)
    public List<InvestPartnerPaymentResponse> getPartnerPaymentsByPlanId(Long planId) {
        Long kitchenId = kitchenContextService.getCurrentKitchenId();
        return partnerPaymentRepository.findByPlanIdAndKitchenIdOrderByPaidAtDescIdDesc(planId, kitchenId).stream()
                .map(this::mapToPartnerPaymentResponse)
                .collect(Collectors.toList());
    }

    @Override
    @Transactional
    public ApiResponse deletePartnerPayment(Long id) {
        Long kitchenId = kitchenContextService.getCurrentKitchenId();
        InvestPartnerPayment payment = partnerPaymentRepository.findByIdAndKitchenId(id, kitchenId)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Partner payment record not found with id: " + id));
        partnerPaymentRepository.delete(payment);
        return new ApiResponse(200, "Partner payment deleted successfully");
    }

    private InvestPartnerPaymentResponse mapToPartnerPaymentResponse(InvestPartnerPayment payment) {
        return InvestPartnerPaymentResponse.builder()
                .id(payment.getId())
                .kitchenId(payment.getKitchenId())
                .planId(payment.getPlanId())
                .partnerId(payment.getPartnerId())
                .partnerName(payment.getPartnerName())
                .orderId(payment.getOrderId())
                .orderNumber(payment.getOrderNumber())
                .payoutId(payment.getPayoutId())
                .orderInvestmentAmount(payment.getOrderInvestmentAmount())
                .amountPaid(payment.getAmountPaid())
                .notes(payment.getNotes())
                .paidAt(payment.getPaidAt())
                .createdAt(payment.getCreatedAt())
                .build();
    }
}
