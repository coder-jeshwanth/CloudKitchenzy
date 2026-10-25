package com.kitchen.backend.service.impl;

import com.kitchen.backend.dto.*;
import com.kitchen.backend.entity.*;
import com.kitchen.backend.repository.*;
import com.kitchen.backend.service.MenuService;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.multipart.MultipartFile;
import org.springframework.web.server.ResponseStatusException;

import java.io.File;
import java.util.ArrayList;
import java.util.Comparator;
import java.util.List;
import java.util.Map;
import java.util.Optional;
import java.util.UUID;
import java.util.stream.Collectors;

@Service
public class MenuServiceImpl implements MenuService {

    @Autowired
    private FoodCategoryRepository foodCategoryRepository;

    @Autowired
    private com.kitchen.backend.service.KitchenContextService kitchenContextService;

    @Autowired
    private FoodItemRepository foodItemRepository;

    @Autowired
    private MenuCategoryLinkageRepository menuCategoryLinkageRepository;

    @Autowired
    private FoodItemVariantRepository foodItemVariantRepository;

    @Autowired
    private LinkFoodItemInventoryRepository linkFoodItemInventoryRepository;

    @Autowired
    private LinkFoodItemVariantInventoryRepository linkFoodItemVariantInventoryRepository;

    @Autowired
    private LinkFoodItemPackagingRepository linkFoodItemPackagingRepository;

    @Autowired
    private LinkFoodItemVariantPackagingRepository linkFoodItemVariantPackagingRepository;

    @Autowired
    private PackagingItemRepository packagingItemRepository;

    @Autowired
    private ConditionMarkupRepository conditionMarkupRepository;

    @Autowired
    private CompetitorPriceRepository competitorPriceRepository;

    @Autowired
    private InventoryItemRepository inventoryItemRepository;

    @Autowired
    private FoodItemChannelPriceRepository foodItemChannelPriceRepository;

    @Autowired
    private FoodItemProfitAnalysisRepository foodItemProfitAnalysisRepository;

    @Autowired
    private com.kitchen.backend.repository.RecipeRepository recipeRepository;

    @Autowired
    private com.kitchen.backend.repository.LinkFoodItemRecipeRepository linkFoodItemRecipeRepository;

    @Override
    public ApiResponse addCategory(FoodCategoryAddRequest request) {
        Long kitchenId = kitchenContextService.getCurrentKitchenId();
        String name = request.getName().trim();

        Optional<FoodCategory> existing = foodCategoryRepository.findByNameAndKitchenId(name, kitchenId);
        if (existing.isPresent()) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Category with name already exists");
        }

        int count = foodCategoryRepository.findByKitchenIdOrderByOrderNumberAsc(kitchenId).size();

        FoodCategory category = FoodCategory.builder()
                .kitchenId(kitchenId)
                .name(name)
                .orderNumber(count + 1)
                .build();

        foodCategoryRepository.save(category);

        return ApiResponse.builder()
                .statusCode(200)
                .message("Category Created Succesfully")
                .build();
    }

    @Override
    public List<FoodCategoryResponse> getAllCategories() {
        Long kitchenId = kitchenContextService.getCurrentKitchenId();
        List<FoodCategory> categories = foodCategoryRepository.findByKitchenIdOrderByOrderNumberAsc(kitchenId);
        return categories.stream().map(cat -> {
            int itemCount = menuCategoryLinkageRepository.findByFoodCategoryId(cat.getId()).size();
            return FoodCategoryResponse.builder()
                    .id(cat.getId())
                    .name(cat.getName())
                    .orderNumber(cat.getOrderNumber())
                    .createdAt(cat.getCreatedAt())
                    .itemCount(itemCount)
                    .build();
        }).collect(Collectors.toList());
    }

    @Override
    public ApiResponse renameCategory(Long id, String newName) {
        FoodCategory category = foodCategoryRepository.findById(id)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Category not found"));

        category.setName(newName.trim());
        foodCategoryRepository.save(category);

        return ApiResponse.builder()
                .statusCode(200)
                .message("Category renamed successfully")
                .build();
    }

    @Override
    @Transactional
    public ApiResponse deleteCategory(Long id) {
        FoodCategory category = foodCategoryRepository.findById(id)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Category not found"));

        menuCategoryLinkageRepository.deleteByFoodCategoryId(id);
        foodCategoryRepository.delete(category);

        return ApiResponse.builder()
                .statusCode(200)
                .message("Category deleted successfully")
                .build();
    }

    @Override
    @Transactional
    public ApiResponse reorderCategories(List<Long> categoryIds) {
        if (categoryIds == null || categoryIds.isEmpty()) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Category IDs list cannot be empty");
        }

        for (int i = 0; i < categoryIds.size(); i++) {
            Long catId = categoryIds.get(i);
            Optional<FoodCategory> catOpt = foodCategoryRepository.findById(catId);
            if (catOpt.isPresent()) {
                FoodCategory cat = catOpt.get();
                cat.setOrderNumber(i + 1);
                foodCategoryRepository.save(cat);
            }
        }

        return ApiResponse.builder()
                .statusCode(200)
                .message("Categories reordered successfully")
                .build();
    }

    @Override
    @Transactional
    public ApiResponse addFoodItem(FoodItemAddRequest request, MultipartFile image) {
        String name = request.getName().trim();

        String imageUrl = request.getImageUrl();
        if (image != null && !image.isEmpty()) {
            imageUrl = saveImage(image);
        }

        FoodType foodType = FoodType.fromString(request.getFoodType());
        boolean isVariant = request.getIsVariant() != null && request.getIsVariant();

        Long kitchenId = kitchenContextService.getCurrentKitchenId();
        int totalItems = foodItemRepository.findByKitchenId(kitchenId).size();

        // 1. Create and save FoodItem
        FoodItem foodItem = FoodItem.builder()
                .kitchenId(kitchenId)
                .name(name)
                .description(request.getDescription() != null ? request.getDescription().trim() : "")
                .foodType(foodType)
                .imageUrl(imageUrl)
                .isVariant(isVariant)
                .orderNumber(totalItems + 1)
                .build();

        FoodItem savedFoodItem = foodItemRepository.save(foodItem);

        // 2. Link categories
        if (request.getCategoryIds() != null && !request.getCategoryIds().isEmpty()) {
            for (Long catId : request.getCategoryIds()) {
                Optional<FoodCategory> catOpt = foodCategoryRepository.findById(catId);
                if (catOpt.isPresent()) {
                    int catItemCount = menuCategoryLinkageRepository.findByFoodCategoryId(catOpt.get().getId()).size();
                    MenuCategoryLinkage linkage = MenuCategoryLinkage.builder()
                            .foodCategory(catOpt.get())
                            .foodItem(savedFoodItem)
                            .orderNumber(catItemCount + 1)
                            .build();
                    menuCategoryLinkageRepository.save(linkage);
                }
            }
        }

        // 3. Link ingredients / packaging / variants
        if (!isVariant) {
            // Ingredients
            if (request.getLinkedIngredients() != null) {
                for (LinkedIngredientDto ingDto : request.getLinkedIngredients()) {
                    if (ingDto.getInventoryItemId() != null) {
                        Optional<InventoryItem> invItemOpt = inventoryItemRepository.findById(ingDto.getInventoryItemId());
                        if (invItemOpt.isPresent()) {
                            LinkFoodItemInventory link = LinkFoodItemInventory.builder()
                                    .foodItem(savedFoodItem)
                                    .inventoryItem(invItemOpt.get())
                                    .unitSize(ingDto.getUnitSize() != null ? ingDto.getUnitSize() : 0.0)
                                    .unitType(UnitType.fromString(ingDto.getUnitType()))
                                    .amount(ingDto.getAmount())
                                    .build();
                            linkFoodItemInventoryRepository.save(link);
                        }
                    }
                }
            }
            // Linked Packagings for non-variant item
            if (request.getLinkedPackagings() != null) {
                for (LinkedPackagingDto pkgDto : request.getLinkedPackagings()) {
                    if (pkgDto.getPackagingItemId() != null) {
                        Optional<PackagingItem> pkgOpt = packagingItemRepository.findById(pkgDto.getPackagingItemId());
                        if (pkgOpt.isPresent()) {
                            PackagingItem pkgItem = pkgOpt.get();
                            double qty = pkgDto.getQuantity() != null ? pkgDto.getQuantity() : 1.0;
                            double pricePerPc = pkgItem.getPricePerPiece() != null ? pkgItem.getPricePerPiece() : 0.0;
                            double cost = pkgDto.getCost() != null ? pkgDto.getCost() : (qty * pricePerPc);

                            LinkFoodItemPackaging linkPkg = LinkFoodItemPackaging.builder()
                                    .foodItem(savedFoodItem)
                                    .packagingItem(pkgItem)
                                    .quantity(qty)
                                    .cost(cost)
                                    .build();
                            linkFoodItemPackagingRepository.save(linkPkg);
                        }
                    }
                }
            }
        } else {
            // Has Variants
            if (request.getVariants() != null) {
                for (VariantDto varDto : request.getVariants()) {
                    PackagingItem primaryPkg = null;
                    double totalVariantPkgCost = 0.0;

                    FoodItemVariant variant = FoodItemVariant.builder()
                            .foodItem(savedFoodItem)
                            .variantName(varDto.getVariantName() != null ? varDto.getVariantName().trim() : "Default Variant")
                            .packagingItem(null)
                            .packagingCost(0.0)
                            .build();
                    FoodItemVariant savedVariant = foodItemVariantRepository.save(variant);

                    if (varDto.getPackagings() != null && !varDto.getPackagings().isEmpty()) {
                        for (LinkedPackagingDto pkgDto : varDto.getPackagings()) {
                            if (pkgDto.getPackagingItemId() != null) {
                                Optional<PackagingItem> pkgOpt = packagingItemRepository.findById(pkgDto.getPackagingItemId());
                                if (pkgOpt.isPresent()) {
                                    PackagingItem pkgItem = pkgOpt.get();
                                    if (primaryPkg == null) {
                                        primaryPkg = pkgItem;
                                    }
                                    double qty = pkgDto.getQuantity() != null ? pkgDto.getQuantity() : 1.0;
                                    double pricePerPc = pkgItem.getPricePerPiece() != null ? pkgItem.getPricePerPiece() : 0.0;
                                    double cost = pkgDto.getCost() != null ? pkgDto.getCost() : (qty * pricePerPc);
                                    totalVariantPkgCost += cost;

                                    LinkFoodItemVariantPackaging varPkgLink = LinkFoodItemVariantPackaging.builder()
                                            .variant(savedVariant)
                                            .packagingItem(pkgItem)
                                            .quantity(qty)
                                            .cost(cost)
                                            .build();
                                    linkFoodItemVariantPackagingRepository.save(varPkgLink);
                                }
                            }
                        }
                    } else if (varDto.getPackagingItemId() != null) {
                        Optional<PackagingItem> pkgOpt = packagingItemRepository.findById(varDto.getPackagingItemId());
                        if (pkgOpt.isPresent()) {
                            primaryPkg = pkgOpt.get();
                            double cost = varDto.getPackagingCost() != null && varDto.getPackagingCost() > 0 ? varDto.getPackagingCost() : (primaryPkg.getPricePerPiece() != null ? primaryPkg.getPricePerPiece() : 0.0);
                            totalVariantPkgCost = cost;

                            LinkFoodItemVariantPackaging varPkgLink = LinkFoodItemVariantPackaging.builder()
                                    .variant(savedVariant)
                                    .packagingItem(primaryPkg)
                                    .quantity(1.0)
                                    .cost(cost)
                                    .build();
                            linkFoodItemVariantPackagingRepository.save(varPkgLink);
                        }
                    }

                    savedVariant.setPackagingItem(primaryPkg);
                    savedVariant.setPackagingCost(totalVariantPkgCost > 0 ? totalVariantPkgCost : (varDto.getPackagingCost() != null ? varDto.getPackagingCost() : 0.0));
                    foodItemVariantRepository.save(savedVariant);

                    if (varDto.getIngredients() != null) {
                        for (LinkedIngredientDto ingDto : varDto.getIngredients()) {
                            if (ingDto.getInventoryItemId() != null) {
                                Optional<InventoryItem> invItemOpt = inventoryItemRepository.findById(ingDto.getInventoryItemId());
                                if (invItemOpt.isPresent()) {
                                    LinkFoodItemVariantInventory varLink = LinkFoodItemVariantInventory.builder()
                                            .variant(savedVariant)
                                            .inventoryItem(invItemOpt.get())
                                            .unitSize(ingDto.getUnitSize() != null ? ingDto.getUnitSize() : 0.0)
                                            .unitType(UnitType.fromString(ingDto.getUnitType()))
                                            .amount(ingDto.getAmount())
                                            .build();
                                    linkFoodItemVariantInventoryRepository.save(varLink);
                                }
                            }
                        }
                    }
                    if (varDto.getLinkedRecipes() != null) {
                        for (LinkedRecipeDto recDto : varDto.getLinkedRecipes()) {
                            if (recDto.getRecipeId() != null) {
                                Optional<com.kitchen.backend.entity.Recipe> recOpt = recipeRepository.findById(recDto.getRecipeId());
                                if (recOpt.isPresent()) {
                                    com.kitchen.backend.entity.Recipe r = recOpt.get();
                                    double units = recDto.getRecipeUnits() != null && recDto.getRecipeUnits() > 0 ? recDto.getRecipeUnits() : 1.0;
                                    double cost = recDto.getCost() != null ? recDto.getCost() : (units * (r.getTotalCost() != null ? r.getTotalCost() : 0.0));
                                    String unit = recDto.getUnit() != null && !recDto.getUnit().trim().isEmpty()
                                            ? recDto.getUnit().trim()
                                            : (r.getUnit() != null ? r.getUnit() : "kg");
                                    com.kitchen.backend.entity.LinkFoodItemRecipe linkRec = com.kitchen.backend.entity.LinkFoodItemRecipe.builder()
                                            .foodItem(savedFoodItem)
                                            .variant(savedVariant)
                                            .recipe(r)
                                            .recipeUnits(units)
                                            .unit(unit)
                                            .cost(cost)
                                            .build();
                                    linkFoodItemRecipeRepository.save(linkRec);
                                }
                            }
                        }
                    }

                    if (varDto.getChannelPrices() != null) {
                        for (ChannelPriceDto cpDto : varDto.getChannelPrices()) {
                            if (cpDto.getPrice() != null && cpDto.getPrice() > 0) {
                                FoodItemChannelPrice cp = FoodItemChannelPrice.builder()
                                        .foodItem(savedFoodItem)
                                        .variant(savedVariant)
                                        .channelName(cpDto.getChannelName() != null ? cpDto.getChannelName().trim() : "Offline")
                                        .price(cpDto.getPrice())
                                        .commissionPercentage(cpDto.getCommissionPercentage() != null ? cpDto.getCommissionPercentage() : 0.0)
                                        .profitAmount(cpDto.getProfitAmount() != null ? cpDto.getProfitAmount() : 0.0)
                                        .build();
                                foodItemChannelPriceRepository.save(cp);
                            }
                        }
                    }
                }
            }
        }

        // 3.5 Link Recipes (Optional for Non-variant items)
        if (!isVariant && request.getLinkedRecipes() != null) {
            for (LinkedRecipeDto recDto : request.getLinkedRecipes()) {
                if (recDto.getRecipeId() != null) {
                    Optional<com.kitchen.backend.entity.Recipe> recOpt = recipeRepository.findById(recDto.getRecipeId());
                    if (recOpt.isPresent()) {
                        com.kitchen.backend.entity.Recipe r = recOpt.get();
                        double units = recDto.getRecipeUnits() != null && recDto.getRecipeUnits() > 0 ? recDto.getRecipeUnits() : 1.0;
                        double cost = recDto.getCost() != null ? recDto.getCost() : (units * (r.getTotalCost() != null ? r.getTotalCost() : 0.0));
                        String unit = recDto.getUnit() != null && !recDto.getUnit().trim().isEmpty()
                                ? recDto.getUnit().trim()
                                : (r.getUnit() != null ? r.getUnit() : "kg");
                        com.kitchen.backend.entity.LinkFoodItemRecipe linkRec = com.kitchen.backend.entity.LinkFoodItemRecipe.builder()
                                .foodItem(savedFoodItem)
                                .variant(null)
                                .recipe(r)
                                .recipeUnits(units)
                                .unit(unit)
                                .cost(cost)
                                .build();
                        linkFoodItemRecipeRepository.save(linkRec);
                    }
                }
            }
        }

        // 4. Link Channel Prices (Non-variant items)
        if (!isVariant && request.getChannelPrices() != null) {
            for (ChannelPriceDto cpDto : request.getChannelPrices()) {
                if (cpDto.getPrice() != null && cpDto.getPrice() > 0) {
                    FoodItemChannelPrice cp = FoodItemChannelPrice.builder()
                            .foodItem(savedFoodItem)
                            .variant(null)
                            .channelName(cpDto.getChannelName() != null ? cpDto.getChannelName().trim() : "Offline")
                            .price(cpDto.getPrice())
                            .commissionPercentage(cpDto.getCommissionPercentage() != null ? cpDto.getCommissionPercentage() : 0.0)
                            .profitAmount(cpDto.getProfitAmount() != null ? cpDto.getProfitAmount() : 0.0)
                            .build();
                    foodItemChannelPriceRepository.save(cp);
                }
            }
        }

        // 5. Link Condition Markups
        if (request.getConditions() != null) {
            for (ConditionDto condDto : request.getConditions()) {
                ConditionMarkup markup = ConditionMarkup.builder()
                        .name(condDto.getName() != null ? condDto.getName().trim() : "")
                        .percentage(condDto.getPercentage() != null ? condDto.getPercentage() : 0.0)
                        .foodItem(savedFoodItem)
                        .build();
                conditionMarkupRepository.save(markup);
            }
        }

        // 6. Link Competitor Prices
        if (request.getCompetitorPrices() != null) {
            for (CompetitorPriceDto compDto : request.getCompetitorPrices()) {
                if (compDto.getRestaurantName() != null && !compDto.getRestaurantName().trim().isEmpty()
                        && compDto.getPrice() != null && compDto.getPrice() > 0) {
                    CompetitorPrice compPrice = CompetitorPrice.builder()
                            .foodItem(savedFoodItem)
                            .deliveryAppName(compDto.getDeliveryApp() != null ? compDto.getDeliveryApp().trim() : "General")
                            .restaurantName(compDto.getRestaurantName().trim())
                            .price(compDto.getPrice())
                            .build();
                    competitorPriceRepository.save(compPrice);
                }
            }
        }

        // 7. Link Profit Analysis Benchmark
        if (request.getProfitAnalyses() != null) {
            for (ProfitAnalysisDto paDto : request.getProfitAnalyses()) {
                if (paDto.getChannelName() != null && !paDto.getChannelName().trim().isEmpty()) {
                    FoodItemProfitAnalysis pa = FoodItemProfitAnalysis.builder()
                            .foodItem(savedFoodItem)
                            .channelName(paDto.getChannelName().trim())
                            .averageMarketPrice(paDto.getAverageMarketPrice() != null ? paDto.getAverageMarketPrice() : 0.0)
                            .commissionPercentage(paDto.getCommissionPercentage() != null ? paDto.getCommissionPercentage() : 0.0)
                            .platformCut(paDto.getPlatformCut() != null ? paDto.getPlatformCut() : 0.0)
                            .netPayout(paDto.getNetPayout() != null ? paDto.getNetPayout() : 0.0)
                            .projectedProfit(paDto.getProjectedProfit() != null ? paDto.getProjectedProfit() : 0.0)
                            .profitMarginPercentage(paDto.getProfitMarginPercentage() != null ? paDto.getProfitMarginPercentage() : 0.0)
                            .build();
                    foodItemProfitAnalysisRepository.save(pa);
                }
            }
        }

        return ApiResponse.builder()
                .statusCode(200)
                .message("Food item created successfully")
                .build();
    }

    @Override
    @Transactional
    public ApiResponse updateFoodItem(Long id, FoodItemAddRequest request, MultipartFile image) {
        FoodItem foodItem = foodItemRepository.findById(id)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Food item not found"));

        String name = request.getName().trim();

        String imageUrl = foodItem.getImageUrl();
        if (image != null && !image.isEmpty()) {
            imageUrl = saveImage(image);
        } else if (request.getImageUrl() != null && !request.getImageUrl().isEmpty()) {
            imageUrl = request.getImageUrl();
        }

        FoodType foodType = FoodType.fromString(request.getFoodType());
        boolean isVariant = request.getIsVariant() != null && request.getIsVariant();

        foodItem.setName(name);
        foodItem.setDescription(request.getDescription() != null ? request.getDescription().trim() : "");
        foodItem.setFoodType(foodType);
        foodItem.setImageUrl(imageUrl);
        foodItem.setIsVariant(isVariant);

        FoodItem savedFoodItem = foodItemRepository.save(foodItem);

        // Clear existing linkages
        menuCategoryLinkageRepository.deleteByFoodItemId(id);
        linkFoodItemInventoryRepository.deleteByFoodItemId(id);
        linkFoodItemPackagingRepository.deleteByFoodItemId(id);
        linkFoodItemRecipeRepository.deleteByFoodItemId(id);
        foodItemChannelPriceRepository.deleteByFoodItemId(id);

        List<FoodItemVariant> existingVariants = foodItemVariantRepository.findByFoodItemId(id);
        for (FoodItemVariant v : existingVariants) {
            linkFoodItemVariantInventoryRepository.deleteByVariantId(v.getId());
            linkFoodItemVariantPackagingRepository.deleteByVariantId(v.getId());
        }
        foodItemVariantRepository.deleteByFoodItemId(id);
        conditionMarkupRepository.deleteByFoodItemId(id);
        competitorPriceRepository.deleteByFoodItemId(id);
        foodItemProfitAnalysisRepository.deleteByFoodItemId(id);

        // 2. Link categories
        if (request.getCategoryIds() != null && !request.getCategoryIds().isEmpty()) {
            for (Long catId : request.getCategoryIds()) {
                Optional<FoodCategory> catOpt = foodCategoryRepository.findById(catId);
                if (catOpt.isPresent()) {
                    int catItemCount = menuCategoryLinkageRepository.findByFoodCategoryId(catOpt.get().getId()).size();
                    MenuCategoryLinkage linkage = MenuCategoryLinkage.builder()
                            .foodCategory(catOpt.get())
                            .foodItem(savedFoodItem)
                            .orderNumber(catItemCount + 1)
                            .build();
                    menuCategoryLinkageRepository.save(linkage);
                }
            }
        }

        // 3. Link ingredients / packaging / variants
        if (!isVariant) {
            if (request.getLinkedIngredients() != null) {
                for (LinkedIngredientDto ingDto : request.getLinkedIngredients()) {
                    if (ingDto.getInventoryItemId() != null) {
                        Optional<InventoryItem> invItemOpt = inventoryItemRepository.findById(ingDto.getInventoryItemId());
                        if (invItemOpt.isPresent()) {
                            LinkFoodItemInventory link = LinkFoodItemInventory.builder()
                                    .foodItem(savedFoodItem)
                                    .inventoryItem(invItemOpt.get())
                                    .unitSize(ingDto.getUnitSize() != null ? ingDto.getUnitSize() : 0.0)
                                    .unitType(UnitType.fromString(ingDto.getUnitType()))
                                    .amount(ingDto.getAmount())
                                    .build();
                            linkFoodItemInventoryRepository.save(link);
                        }
                    }
                }
            }
            if (request.getLinkedPackagings() != null) {
                for (LinkedPackagingDto pkgDto : request.getLinkedPackagings()) {
                    if (pkgDto.getPackagingItemId() != null) {
                        Optional<PackagingItem> pkgOpt = packagingItemRepository.findById(pkgDto.getPackagingItemId());
                        if (pkgOpt.isPresent()) {
                            PackagingItem pkgItem = pkgOpt.get();
                            double qty = pkgDto.getQuantity() != null ? pkgDto.getQuantity() : 1.0;
                            double pricePerPc = pkgItem.getPricePerPiece() != null ? pkgItem.getPricePerPiece() : 0.0;
                            double cost = pkgDto.getCost() != null ? pkgDto.getCost() : (qty * pricePerPc);

                            LinkFoodItemPackaging linkPkg = LinkFoodItemPackaging.builder()
                                    .foodItem(savedFoodItem)
                                    .packagingItem(pkgItem)
                                    .quantity(qty)
                                    .cost(cost)
                                    .build();
                            linkFoodItemPackagingRepository.save(linkPkg);
                        }
                    }
                }
            }
        } else {
            if (request.getVariants() != null) {
                for (VariantDto varDto : request.getVariants()) {
                    PackagingItem primaryPkg = null;
                    double totalVariantPkgCost = 0.0;

                    FoodItemVariant variant = FoodItemVariant.builder()
                            .foodItem(savedFoodItem)
                            .variantName(varDto.getVariantName() != null ? varDto.getVariantName().trim() : "Default Variant")
                            .packagingItem(null)
                            .packagingCost(0.0)
                            .build();
                    FoodItemVariant savedVariant = foodItemVariantRepository.save(variant);

                    if (varDto.getPackagings() != null && !varDto.getPackagings().isEmpty()) {
                        for (LinkedPackagingDto pkgDto : varDto.getPackagings()) {
                            if (pkgDto.getPackagingItemId() != null) {
                                Optional<PackagingItem> pkgOpt = packagingItemRepository.findById(pkgDto.getPackagingItemId());
                                if (pkgOpt.isPresent()) {
                                    PackagingItem pkgItem = pkgOpt.get();
                                    if (primaryPkg == null) {
                                        primaryPkg = pkgItem;
                                    }
                                    double qty = pkgDto.getQuantity() != null ? pkgDto.getQuantity() : 1.0;
                                    double pricePerPc = pkgItem.getPricePerPiece() != null ? pkgItem.getPricePerPiece() : 0.0;
                                    double cost = pkgDto.getCost() != null ? pkgDto.getCost() : (qty * pricePerPc);
                                    totalVariantPkgCost += cost;

                                    LinkFoodItemVariantPackaging varPkgLink = LinkFoodItemVariantPackaging.builder()
                                            .variant(savedVariant)
                                            .packagingItem(pkgItem)
                                            .quantity(qty)
                                            .cost(cost)
                                            .build();
                                    linkFoodItemVariantPackagingRepository.save(varPkgLink);
                                }
                            }
                        }
                    } else if (varDto.getPackagingItemId() != null) {
                        Optional<PackagingItem> pkgOpt = packagingItemRepository.findById(varDto.getPackagingItemId());
                        if (pkgOpt.isPresent()) {
                            primaryPkg = pkgOpt.get();
                            double cost = varDto.getPackagingCost() != null && varDto.getPackagingCost() > 0 ? varDto.getPackagingCost() : (primaryPkg.getPricePerPiece() != null ? primaryPkg.getPricePerPiece() : 0.0);
                            totalVariantPkgCost = cost;

                            LinkFoodItemVariantPackaging varPkgLink = LinkFoodItemVariantPackaging.builder()
                                    .variant(savedVariant)
                                    .packagingItem(primaryPkg)
                                    .quantity(1.0)
                                    .cost(cost)
                                    .build();
                            linkFoodItemVariantPackagingRepository.save(varPkgLink);
                        }
                    }

                    savedVariant.setPackagingItem(primaryPkg);
                    savedVariant.setPackagingCost(totalVariantPkgCost > 0 ? totalVariantPkgCost : (varDto.getPackagingCost() != null ? varDto.getPackagingCost() : 0.0));
                    foodItemVariantRepository.save(savedVariant);

                    if (varDto.getIngredients() != null) {
                        for (LinkedIngredientDto ingDto : varDto.getIngredients()) {
                            if (ingDto.getInventoryItemId() != null) {
                                Optional<InventoryItem> invItemOpt = inventoryItemRepository.findById(ingDto.getInventoryItemId());
                                if (invItemOpt.isPresent()) {
                                    LinkFoodItemVariantInventory varLink = LinkFoodItemVariantInventory.builder()
                                            .variant(savedVariant)
                                            .inventoryItem(invItemOpt.get())
                                            .unitSize(ingDto.getUnitSize() != null ? ingDto.getUnitSize() : 0.0)
                                            .unitType(UnitType.fromString(ingDto.getUnitType()))
                                            .amount(ingDto.getAmount())
                                            .build();
                                    linkFoodItemVariantInventoryRepository.save(varLink);
                                }
                            }
                        }
                    }

                    if (varDto.getLinkedRecipes() != null) {
                        for (LinkedRecipeDto recDto : varDto.getLinkedRecipes()) {
                            if (recDto.getRecipeId() != null) {
                                Optional<com.kitchen.backend.entity.Recipe> recOpt = recipeRepository.findById(recDto.getRecipeId());
                                if (recOpt.isPresent()) {
                                    com.kitchen.backend.entity.Recipe r = recOpt.get();
                                    double units = recDto.getRecipeUnits() != null && recDto.getRecipeUnits() > 0 ? recDto.getRecipeUnits() : 1.0;
                                    double cost = recDto.getCost() != null ? recDto.getCost() : (units * (r.getTotalCost() != null ? r.getTotalCost() : 0.0));
                                    String unit = recDto.getUnit() != null && !recDto.getUnit().trim().isEmpty()
                                            ? recDto.getUnit().trim()
                                            : (r.getUnit() != null ? r.getUnit() : "kg");
                                    com.kitchen.backend.entity.LinkFoodItemRecipe linkRec = com.kitchen.backend.entity.LinkFoodItemRecipe.builder()
                                            .foodItem(savedFoodItem)
                                            .variant(savedVariant)
                                            .recipe(r)
                                            .recipeUnits(units)
                                            .unit(unit)
                                            .cost(cost)
                                            .build();
                                    linkFoodItemRecipeRepository.save(linkRec);
                                }
                            }
                        }
                    }

                    if (varDto.getChannelPrices() != null) {
                        for (ChannelPriceDto cpDto : varDto.getChannelPrices()) {
                            if (cpDto.getPrice() != null && cpDto.getPrice() > 0) {
                                FoodItemChannelPrice cp = FoodItemChannelPrice.builder()
                                        .foodItem(savedFoodItem)
                                        .variant(savedVariant)
                                        .channelName(cpDto.getChannelName() != null ? cpDto.getChannelName().trim() : "Offline")
                                        .price(cpDto.getPrice())
                                        .commissionPercentage(cpDto.getCommissionPercentage() != null ? cpDto.getCommissionPercentage() : 0.0)
                                        .profitAmount(cpDto.getProfitAmount() != null ? cpDto.getProfitAmount() : 0.0)
                                        .build();
                                foodItemChannelPriceRepository.save(cp);
                            }
                        }
                    }
                }
            }
        }

        // 3.5 Link Recipes (Optional for Non-variant items)
        if (!isVariant && request.getLinkedRecipes() != null) {
            for (LinkedRecipeDto recDto : request.getLinkedRecipes()) {
                if (recDto.getRecipeId() != null) {
                    Optional<com.kitchen.backend.entity.Recipe> recOpt = recipeRepository.findById(recDto.getRecipeId());
                    if (recOpt.isPresent()) {
                        com.kitchen.backend.entity.Recipe r = recOpt.get();
                        double units = recDto.getRecipeUnits() != null && recDto.getRecipeUnits() > 0 ? recDto.getRecipeUnits() : 1.0;
                        double cost = recDto.getCost() != null ? recDto.getCost() : (units * (r.getTotalCost() != null ? r.getTotalCost() : 0.0));
                        String unit = recDto.getUnit() != null && !recDto.getUnit().trim().isEmpty()
                                ? recDto.getUnit().trim()
                                : (r.getUnit() != null ? r.getUnit() : "kg");
                        com.kitchen.backend.entity.LinkFoodItemRecipe linkRec = com.kitchen.backend.entity.LinkFoodItemRecipe.builder()
                                .foodItem(savedFoodItem)
                                .variant(null)
                                .recipe(r)
                                .recipeUnits(units)
                                .unit(unit)
                                .cost(cost)
                                .build();
                        linkFoodItemRecipeRepository.save(linkRec);
                    }
                }
            }
        }

        // 4. Link Channel Prices (Non-variant items)
        if (!isVariant && request.getChannelPrices() != null) {
            for (ChannelPriceDto cpDto : request.getChannelPrices()) {
                if (cpDto.getPrice() != null && cpDto.getPrice() > 0) {
                    FoodItemChannelPrice cp = FoodItemChannelPrice.builder()
                            .foodItem(savedFoodItem)
                            .variant(null)
                            .channelName(cpDto.getChannelName() != null ? cpDto.getChannelName().trim() : "Offline")
                            .price(cpDto.getPrice())
                            .commissionPercentage(cpDto.getCommissionPercentage() != null ? cpDto.getCommissionPercentage() : 0.0)
                            .profitAmount(cpDto.getProfitAmount() != null ? cpDto.getProfitAmount() : 0.0)
                            .build();
                    foodItemChannelPriceRepository.save(cp);
                }
            }
        }

        // 5. Link Condition Markups
        if (request.getConditions() != null) {
            for (ConditionDto condDto : request.getConditions()) {
                ConditionMarkup markup = ConditionMarkup.builder()
                        .name(condDto.getName() != null ? condDto.getName().trim() : "")
                        .percentage(condDto.getPercentage() != null ? condDto.getPercentage() : 0.0)
                        .foodItem(savedFoodItem)
                        .build();
                conditionMarkupRepository.save(markup);
            }
        }

        // 6. Link Competitor Prices
        if (request.getCompetitorPrices() != null) {
            for (CompetitorPriceDto compDto : request.getCompetitorPrices()) {
                if (compDto.getRestaurantName() != null && !compDto.getRestaurantName().trim().isEmpty()
                        && compDto.getPrice() != null && compDto.getPrice() > 0) {
                    CompetitorPrice compPrice = CompetitorPrice.builder()
                            .foodItem(savedFoodItem)
                            .deliveryAppName(compDto.getDeliveryApp() != null ? compDto.getDeliveryApp().trim() : "General")
                            .restaurantName(compDto.getRestaurantName().trim())
                            .price(compDto.getPrice())
                            .build();
                    competitorPriceRepository.save(compPrice);
                }
            }
        }

        // 7. Link Profit Analysis Benchmark
        if (request.getProfitAnalyses() != null) {
            for (ProfitAnalysisDto paDto : request.getProfitAnalyses()) {
                if (paDto.getChannelName() != null && !paDto.getChannelName().trim().isEmpty()) {
                    FoodItemProfitAnalysis pa = FoodItemProfitAnalysis.builder()
                            .foodItem(savedFoodItem)
                            .channelName(paDto.getChannelName().trim())
                            .averageMarketPrice(paDto.getAverageMarketPrice() != null ? paDto.getAverageMarketPrice() : 0.0)
                            .commissionPercentage(paDto.getCommissionPercentage() != null ? paDto.getCommissionPercentage() : 0.0)
                            .platformCut(paDto.getPlatformCut() != null ? paDto.getPlatformCut() : 0.0)
                            .netPayout(paDto.getNetPayout() != null ? paDto.getNetPayout() : 0.0)
                            .projectedProfit(paDto.getProjectedProfit() != null ? paDto.getProjectedProfit() : 0.0)
                            .profitMarginPercentage(paDto.getProfitMarginPercentage() != null ? paDto.getProfitMarginPercentage() : 0.0)
                            .build();
                    foodItemProfitAnalysisRepository.save(pa);
                }
            }
        }

        return ApiResponse.builder()
                .statusCode(200)
                .message("Food item updated successfully")
                .build();
    }

    @Override
    public List<FoodItemResponse> getAllFoodItems() {
        Long kitchenId = kitchenContextService.getCurrentKitchenId();
        List<FoodItem> items = foodItemRepository.findByKitchenId(kitchenId);
        items.sort(Comparator.comparing(FoodItem::getOrderNumber, Comparator.nullsLast(Comparator.naturalOrder()))
                .thenComparing(FoodItem::getId));
        return items.stream().map(this::mapToFoodItemResponse).collect(Collectors.toList());
    }

    @Override
    public List<FoodItemResponse> getFoodItemsByCategory(Long categoryId) {
        List<MenuCategoryLinkage> linkages = menuCategoryLinkageRepository.findByFoodCategoryId(categoryId);
        linkages.sort(Comparator.comparing(MenuCategoryLinkage::getOrderNumber, Comparator.nullsLast(Comparator.naturalOrder()))
                .thenComparing(l -> l.getFoodItem().getOrderNumber(), Comparator.nullsLast(Comparator.naturalOrder()))
                .thenComparing(MenuCategoryLinkage::getId));
        return linkages.stream().map(l -> mapToFoodItemResponse(l.getFoodItem())).collect(Collectors.toList());
    }

    @Override
    @Transactional
    public ApiResponse reorderFoodItems(Long categoryId, List<Long> itemIds) {
        if (itemIds == null || itemIds.isEmpty()) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Item IDs list cannot be empty");
        }

        if (categoryId != null) {
            List<MenuCategoryLinkage> linkages = menuCategoryLinkageRepository.findByFoodCategoryId(categoryId);
            Map<Long, MenuCategoryLinkage> linkageMap = linkages.stream()
                    .collect(Collectors.toMap(l -> l.getFoodItem().getId(), l -> l, (a, b) -> a));
            for (int i = 0; i < itemIds.size(); i++) {
                Long itemId = itemIds.get(i);
                MenuCategoryLinkage link = linkageMap.get(itemId);
                if (link != null) {
                    link.setOrderNumber(i + 1);
                    menuCategoryLinkageRepository.save(link);
                }
            }
        }

        for (int i = 0; i < itemIds.size(); i++) {
            Long itemId = itemIds.get(i);
            Optional<FoodItem> itemOpt = foodItemRepository.findById(itemId);
            if (itemOpt.isPresent()) {
                FoodItem item = itemOpt.get();
                item.setOrderNumber(i + 1);
                foodItemRepository.save(item);
            }
        }

        return ApiResponse.builder()
                .statusCode(200)
                .message("Food items reordered successfully")
                .build();
    }

    @Override
    @Transactional
    public ApiResponse deleteFoodItem(Long id) {
        FoodItem item = foodItemRepository.findById(id)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Food item not found"));

        menuCategoryLinkageRepository.deleteByFoodItemId(id);
        linkFoodItemInventoryRepository.deleteByFoodItemId(id);
        linkFoodItemPackagingRepository.deleteByFoodItemId(id);
        linkFoodItemRecipeRepository.deleteByFoodItemId(id);
        foodItemChannelPriceRepository.deleteByFoodItemId(id);

        List<FoodItemVariant> existingVariants = foodItemVariantRepository.findByFoodItemId(id);
        for (FoodItemVariant v : existingVariants) {
            linkFoodItemVariantInventoryRepository.deleteByVariantId(v.getId());
            linkFoodItemVariantPackagingRepository.deleteByVariantId(v.getId());
            linkFoodItemRecipeRepository.deleteByVariantId(v.getId());
        }
        foodItemVariantRepository.deleteByFoodItemId(id);
        conditionMarkupRepository.deleteByFoodItemId(id);
        competitorPriceRepository.deleteByFoodItemId(id);
        foodItemProfitAnalysisRepository.deleteByFoodItemId(id);

        foodItemRepository.delete(item);

        return ApiResponse.builder()
                .statusCode(200)
                .message("Food item deleted successfully")
                .build();
    }

    private FoodItemResponse mapToFoodItemResponse(FoodItem item) {
        List<MenuCategoryLinkage> linkages = menuCategoryLinkageRepository.findByFoodItemId(item.getId());
        List<Long> catIds = linkages.stream().map(l -> l.getFoodCategory().getId()).collect(Collectors.toList());
        List<String> catNames = linkages.stream().map(l -> l.getFoodCategory().getName()).collect(Collectors.toList());

        List<LinkedIngredientDto> linkedIngredients = new ArrayList<>();
        List<LinkedPackagingDto> linkedPackagings = new ArrayList<>();

        if (!Boolean.TRUE.equals(item.getIsVariant())) {
            List<LinkFoodItemInventory> itemIngs = linkFoodItemInventoryRepository.findByFoodItemId(item.getId());
            linkedIngredients = itemIngs.stream().map(ii -> LinkedIngredientDto.builder()
                    .inventoryItemId(ii.getInventoryItem().getId())
                    .itemName(ii.getInventoryItem().getName())
                    .categoryName(ii.getInventoryItem().getCategory() != null ? ii.getInventoryItem().getCategory().getName() : "")
                    .unitSize(ii.getUnitSize())
                    .unitType(ii.getUnitType() != null ? ii.getUnitType().name() : "Kg")
                    .amount(ii.getAmount())
                    .build()).collect(Collectors.toList());

            List<LinkFoodItemPackaging> itemPkgs = linkFoodItemPackagingRepository.findByFoodItemId(item.getId());
            linkedPackagings = itemPkgs.stream().map(ip -> LinkedPackagingDto.builder()
                    .packagingItemId(ip.getPackagingItem().getId())
                    .packagingItemName(ip.getPackagingItem().getName())
                    .unitType(ip.getPackagingItem().getUnitType())
                    .quantity(ip.getQuantity())
                    .pricePerPiece(ip.getPackagingItem().getPricePerPiece())
                    .cost(ip.getCost())
                    .build()).collect(Collectors.toList());
        }

        List<VariantDto> variants = null;
        if (Boolean.TRUE.equals(item.getIsVariant())) {
            List<FoodItemVariant> itemVariants = foodItemVariantRepository.findByFoodItemId(item.getId());
            variants = itemVariants.stream().map(v -> {
                List<LinkFoodItemVariantInventory> vIngs = linkFoodItemVariantInventoryRepository.findByVariantId(v.getId());
                List<LinkedIngredientDto> varIngs = vIngs.stream().map(vi -> LinkedIngredientDto.builder()
                        .inventoryItemId(vi.getInventoryItem().getId())
                        .itemName(vi.getInventoryItem().getName())
                        .categoryName(vi.getInventoryItem().getCategory() != null ? vi.getInventoryItem().getCategory().getName() : "")
                        .unitSize(vi.getUnitSize())
                        .unitType(vi.getUnitType() != null ? vi.getUnitType().name() : "Kg")
                        .amount(vi.getAmount())
                        .build()).collect(Collectors.toList());

                List<LinkFoodItemVariantPackaging> vPkgs = linkFoodItemVariantPackagingRepository.findByVariantId(v.getId());
                List<LinkedPackagingDto> varPackagings = vPkgs.stream().map(vp -> LinkedPackagingDto.builder()
                        .packagingItemId(vp.getPackagingItem().getId())
                        .packagingItemName(vp.getPackagingItem().getName())
                        .unitType(vp.getPackagingItem().getUnitType())
                        .quantity(vp.getQuantity())
                        .pricePerPiece(vp.getPackagingItem().getPricePerPiece())
                        .cost(vp.getCost())
                        .build()).collect(Collectors.toList());

                if (varPackagings.isEmpty() && v.getPackagingItem() != null) {
                    varPackagings.add(LinkedPackagingDto.builder()
                            .packagingItemId(v.getPackagingItem().getId())
                            .packagingItemName(v.getPackagingItem().getName())
                            .unitType(v.getPackagingItem().getUnitType())
                            .quantity(1.0)
                            .pricePerPiece(v.getPackagingItem().getPricePerPiece())
                            .cost(v.getPackagingCost() != null ? v.getPackagingCost() : (v.getPackagingItem().getPricePerPiece() != null ? v.getPackagingItem().getPricePerPiece() : 0.0))
                            .build());
                }

                List<FoodItemChannelPrice> varPrices = foodItemChannelPriceRepository.findByVariantId(v.getId());
                List<ChannelPriceDto> varChannelPrices = varPrices.stream().map(cp -> ChannelPriceDto.builder()
                        .id(cp.getId())
                        .channelName(cp.getChannelName())
                        .price(cp.getPrice())
                        .commissionPercentage(cp.getCommissionPercentage())
                        .profitAmount(cp.getProfitAmount())
                        .variantId(v.getId())
                        .variantName(v.getVariantName())
                        .build()).collect(Collectors.toList());

                List<com.kitchen.backend.entity.LinkFoodItemRecipe> varRecipes = linkFoodItemRecipeRepository.findByVariantId(v.getId());
                List<LinkedRecipeDto> varLinkedRecipes = varRecipes.stream().map(lr -> LinkedRecipeDto.builder()
                        .id(lr.getId())
                        .recipeId(lr.getRecipe().getId())
                        .recipeName(lr.getRecipe().getName())
                        .recipeUnits(lr.getRecipeUnits())
                        .unit(lr.getUnit() != null && !lr.getUnit().trim().isEmpty() ? lr.getUnit() : (lr.getRecipe() != null ? lr.getRecipe().getUnit() : "kg"))
                        .cost(lr.getCost())
                        .build()).collect(Collectors.toList());

                return VariantDto.builder()
                        .id(v.getId())
                        .variantName(v.getVariantName())
                        .packagingItemId(v.getPackagingItem() != null ? v.getPackagingItem().getId() : null)
                        .packagingItemName(v.getPackagingItem() != null ? v.getPackagingItem().getName() : null)
                        .packagingCost(v.getPackagingCost() != null ? v.getPackagingCost() : (v.getPackagingItem() != null ? v.getPackagingItem().getPricePerPiece() : null))
                        .packagings(varPackagings)
                        .ingredients(varIngs)
                        .linkedRecipes(varLinkedRecipes)
                        .channelPrices(varChannelPrices)
                        .build();
            }).collect(Collectors.toList());
        }

        List<ConditionMarkup> markups = conditionMarkupRepository.findByFoodItemId(item.getId());
        List<ConditionDto> conditions = markups.stream().map(m -> ConditionDto.builder()
                .id(m.getId())
                .name(m.getName())
                .percentage(m.getPercentage())
                .build()).collect(Collectors.toList());

        List<CompetitorPrice> compPrices = competitorPriceRepository.findByFoodItemId(item.getId());
        List<CompetitorPriceDto> competitorPrices = compPrices.stream().map(cp -> CompetitorPriceDto.builder()
                .id(cp.getId())
                .deliveryApp(cp.getDeliveryAppName())
                .restaurantName(cp.getRestaurantName())
                .price(cp.getPrice())
                .build()).collect(Collectors.toList());

        List<FoodItemChannelPrice> itemChannelPrices = foodItemChannelPriceRepository.findByFoodItemId(item.getId());
        List<ChannelPriceDto> channelPrices = itemChannelPrices.stream()
                .filter(cp -> cp.getVariant() == null)
                .map(cp -> ChannelPriceDto.builder()
                        .id(cp.getId())
                        .channelName(cp.getChannelName())
                        .price(cp.getPrice())
                        .commissionPercentage(cp.getCommissionPercentage())
                        .profitAmount(cp.getProfitAmount())
                        .build()).collect(Collectors.toList());

        List<FoodItemProfitAnalysis> itemProfitAnalyses = foodItemProfitAnalysisRepository.findByFoodItemId(item.getId());
        List<ProfitAnalysisDto> profitAnalyses = itemProfitAnalyses.stream().map(pa -> ProfitAnalysisDto.builder()
                .id(pa.getId())
                .channelName(pa.getChannelName())
                .averageMarketPrice(pa.getAverageMarketPrice())
                .commissionPercentage(pa.getCommissionPercentage())
                .platformCut(pa.getPlatformCut())
                .netPayout(pa.getNetPayout())
                .projectedProfit(pa.getProjectedProfit())
                .profitMarginPercentage(pa.getProfitMarginPercentage())
                .build()).collect(Collectors.toList());

        List<com.kitchen.backend.entity.LinkFoodItemRecipe> recipes;
        if (Boolean.TRUE.equals(item.getIsVariant())) {
            recipes = java.util.Collections.emptyList();
        } else {
            recipes = linkFoodItemRecipeRepository.findByFoodItemIdAndVariantIsNull(item.getId());
            if (recipes.isEmpty()) {
                recipes = linkFoodItemRecipeRepository.findByFoodItemId(item.getId()).stream()
                        .filter(lr -> lr.getVariant() == null)
                        .collect(Collectors.toList());
            }
        }
        List<LinkedRecipeDto> linkedRecipes = recipes.stream().map(lr -> LinkedRecipeDto.builder()
                .id(lr.getId())
                .recipeId(lr.getRecipe().getId())
                .recipeName(lr.getRecipe().getName())
                .recipeUnits(lr.getRecipeUnits())
                .unit(lr.getUnit() != null && !lr.getUnit().trim().isEmpty() ? lr.getUnit() : (lr.getRecipe() != null ? lr.getRecipe().getUnit() : "kg"))
                .cost(lr.getCost())
                .build()).collect(Collectors.toList());

        return FoodItemResponse.builder()
                .id(item.getId())
                .name(item.getName())
                .description(item.getDescription())
                .foodType(item.getFoodType())
                .imageUrl(item.getImageUrl())
                .isVariant(item.getIsVariant())
                .categoryIds(catIds)
                .categoryNames(catNames)
                .linkedIngredients(linkedIngredients)
                .linkedPackagings(linkedPackagings)
                .linkedRecipes(linkedRecipes)
                .variants(variants)
                .conditions(conditions)
                .channelPrices(channelPrices)
                .competitorPrices(competitorPrices)
                .profitAnalyses(profitAnalyses)
                .orderNumber(item.getOrderNumber())
                .createdAt(item.getCreatedAt())
                .build();
    }

    private String saveImage(MultipartFile image) {
        if (image == null || image.isEmpty()) {
            return null;
        }
        try {
            File uploadDirFile = new File("../frontend/public/uploads/").getAbsoluteFile();
            if (!uploadDirFile.exists()) {
                uploadDirFile.mkdirs();
            }

            String originalFilename = image.getOriginalFilename();
            String fileExtension = "";
            if (originalFilename != null && originalFilename.contains(".")) {
                fileExtension = originalFilename.substring(originalFilename.lastIndexOf("."));
            }
            String filename = UUID.randomUUID().toString() + fileExtension;
            File destinationFile = new File(uploadDirFile, filename).getAbsoluteFile();
            image.transferTo(destinationFile);

            return "/uploads/" + filename;
        } catch (Exception e) {
            throw new ResponseStatusException(HttpStatus.INTERNAL_SERVER_ERROR, "Failed to save upload image: " + e.getMessage());
        }
    }
}
