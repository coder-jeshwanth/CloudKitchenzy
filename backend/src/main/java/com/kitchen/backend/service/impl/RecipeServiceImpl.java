package com.kitchen.backend.service.impl;

import com.kitchen.backend.dto.*;
import com.kitchen.backend.entity.Recipe;
import com.kitchen.backend.entity.RecipeIngredient;
import com.kitchen.backend.entity.RecipeVariant;
import com.kitchen.backend.entity.OutGoingInventory;
import com.kitchen.backend.entity.TransactionType;
import com.kitchen.backend.entity.UnitType;
import com.kitchen.backend.repository.InventoryItemRepository;
import com.kitchen.backend.repository.OutGoingInventoryRepository;
import com.kitchen.backend.repository.RecipeRepository;
import com.kitchen.backend.service.KitchenContextService;
import com.kitchen.backend.service.RecipeService;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.multipart.MultipartFile;
import org.springframework.web.server.ResponseStatusException;

import java.io.File;
import java.io.InputStream;
import java.nio.file.Files;
import java.nio.file.StandardCopyOption;
import java.time.LocalDateTime;
import java.util.ArrayList;
import java.util.List;
import java.util.UUID;
import java.util.stream.Collectors;

@Service
@RequiredArgsConstructor
@Slf4j
public class RecipeServiceImpl implements RecipeService {

    private final RecipeRepository recipeRepository;
    private final com.kitchen.backend.repository.RecipeTransactionRepository recipeTransactionRepository;
    private final KitchenContextService kitchenContextService;
    private final OutGoingInventoryRepository outGoingInventoryRepository;
    private final InventoryItemRepository inventoryItemRepository;

    @Override
    @Transactional(readOnly = true)
    public List<RecipeResponse> getAllRecipes(String status) {
        Long kitchenId = kitchenContextService.getCurrentKitchenId();
        List<Recipe> recipes;
        if ("ACTIVE".equalsIgnoreCase(status)) {
            recipes = recipeRepository.findByKitchenIdAndIsActiveOrderByCreatedAtDesc(kitchenId, true);
        } else if ("INACTIVE".equalsIgnoreCase(status)) {
            recipes = recipeRepository.findByKitchenIdAndIsActiveOrderByCreatedAtDesc(kitchenId, false);
        } else {
            recipes = recipeRepository.findByKitchenIdOrderByCreatedAtDesc(kitchenId);
        }
        return recipes.stream().map(this::mapToResponse).collect(Collectors.toList());
    }

    @Override
    @Transactional(readOnly = true)
    public RecipeStatsResponse getRecipeStats() {
        Long kitchenId = kitchenContextService.getCurrentKitchenId();
        long total = recipeRepository.countByKitchenId(kitchenId);
        long active = recipeRepository.countByKitchenIdAndIsActive(kitchenId, true);
        long inactive = recipeRepository.countByKitchenIdAndIsActive(kitchenId, false);
        return RecipeStatsResponse.builder()
                .totalRecipes(total)
                .activeRecipes(active)
                .inactiveRecipes(inactive)
                .build();
    }

    @Override
    @Transactional(readOnly = true)
    public RecipeResponse getRecipeById(Long id) {
        Long kitchenId = kitchenContextService.getCurrentKitchenId();
        Recipe recipe = recipeRepository.findByIdAndKitchenId(id, kitchenId)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Recipe not found"));
        return mapToResponse(recipe);
    }

    @Override
    @Transactional
    public RecipeResponse addRecipe(RecipeRequest request, MultipartFile image) {
        Long kitchenId = kitchenContextService.getCurrentKitchenId();
        String name = request.getName() != null ? request.getName().trim() : "";
        if (name.isEmpty()) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Recipe name is required");
        }

        String imageUrl = request.getImageUrl();
        if (image != null && !image.isEmpty()) {
            imageUrl = saveImage(image);
        }

        Double yieldVolume = request.getYieldVolume() != null && request.getYieldVolume() > 0 ? request.getYieldVolume() : 1.0;
        String unit = request.getUnit() != null && !request.getUnit().trim().isEmpty() ? request.getUnit().trim() : "Litre";
        Double totalCost = request.getTotalCost() != null ? request.getTotalCost() : 0.0;
        Double costPerUnit = Math.round((totalCost / yieldVolume) * 100.0) / 100.0;
        Double initialStock = request.getCurrentStock() != null ? request.getCurrentStock() : yieldVolume;

        Recipe recipe = Recipe.builder()
                .kitchenId(kitchenId)
                .name(name)
                .description(request.getDescription() != null ? request.getDescription().trim() : "")
                .imageUrl(imageUrl)
                .totalCost(totalCost)
                .yieldVolume(yieldVolume)
                .unit(unit)
                .currentStock(initialStock)
                .costPerUnit(costPerUnit)
                .isActive(request.getIsActive() != null ? request.getIsActive() : true)
                .ingredients(new ArrayList<>())
                .variants(new ArrayList<>())
                .build();

        if (request.getIngredients() != null) {
            for (RecipeIngredientDto ingDto : request.getIngredients()) {
                RecipeIngredient ing = RecipeIngredient.builder()
                        .recipe(recipe)
                        .inventoryItemId(ingDto.getInventoryItemId())
                        .ingredientName(ingDto.getIngredientName() != null ? ingDto.getIngredientName().trim() : "")
                        .startingStock(ingDto.getStartingStock() != null ? ingDto.getStartingStock() : 0.0)
                        .remainingStock(ingDto.getRemainingStock() != null ? ingDto.getRemainingStock() : 0.0)
                        .consumedUnits(ingDto.getConsumedUnits() != null ? ingDto.getConsumedUnits() : 0.0)
                        .unit(ingDto.getUnit() != null ? ingDto.getUnit().trim() : "gm")
                        .costPerUnit(ingDto.getCostPerUnit() != null ? ingDto.getCostPerUnit() : 0.0)
                        .subtotalCost(ingDto.getSubtotalCost() != null ? ingDto.getSubtotalCost() : 0.0)
                        .build();
                recipe.getIngredients().add(ing);
            }
        }

        if (request.getVariants() != null) {
            for (RecipeVariantDto varDto : request.getVariants()) {
                RecipeVariant variant = RecipeVariant.builder()
                        .recipe(recipe)
                        .variantName(varDto.getVariantName() != null ? varDto.getVariantName().trim() : "")
                        .recipeUnits(varDto.getRecipeUnits() != null ? varDto.getRecipeUnits() : 1.0)
                        .variantCost(varDto.getVariantCost() != null ? varDto.getVariantCost() : 0.0)
                        .sellingPrice(varDto.getSellingPrice())
                        .build();
                recipe.getVariants().add(variant);
            }
        }

        Recipe saved = recipeRepository.save(recipe);

        // Automatically record initial formulation as an INCOMING batch transaction with preparation date
        LocalDateTime batchTimestamp = LocalDateTime.now();
        if (request.getPreparationDate() != null && !request.getPreparationDate().trim().isEmpty()) {
            try {
                String dStr = request.getPreparationDate().trim();
                if (dStr.length() == 10) {
                    batchTimestamp = java.time.LocalDate.parse(dStr).atStartOfDay();
                } else {
                    batchTimestamp = LocalDateTime.parse(dStr);
                }
            } catch (Exception ignored) {}
        }

        com.kitchen.backend.entity.RecipeTransaction initTx = com.kitchen.backend.entity.RecipeTransaction.builder()
                .kitchenId(kitchenId)
                .recipeId(saved.getId())
                .recipeName(saved.getName())
                .transactionType("INCOMING")
                .units(initialStock)
                .amount(saved.getTotalCost() != null ? saved.getTotalCost() : 0.0)
                .notes("Initial recipe batch formulation (" + initialStock + " " + unit + ")")
                .timestamp(batchTimestamp)
                .build();
        recipeTransactionRepository.save(initTx);

        // Deduct consumed linked ingredients from inventory and record Sold outgoing inventory transactions
        if (request.getIngredients() != null) {
            for (RecipeIngredientDto ingDto : request.getIngredients()) {
                if (ingDto.getInventoryItemId() != null && ingDto.getConsumedUnits() != null && ingDto.getConsumedUnits() > 0) {
                    java.util.Optional<com.kitchen.backend.entity.InventoryItem> invItemOpt = inventoryItemRepository.findById(ingDto.getInventoryItemId());
                    if (invItemOpt.isPresent()) {
                        com.kitchen.backend.entity.InventoryItem invItem = invItemOpt.get();
                        OutGoingInventory outgoing = OutGoingInventory.builder()
                                .kitchenId(kitchenId)
                                .timestamp(batchTimestamp)
                                .transactionType(TransactionType.Sold)
                                .category(invItem.getCategory())
                                .item(invItem)
                                .unitSize(ingDto.getConsumedUnits())
                                .unitType(UnitType.fromString(ingDto.getUnit()))
                                .amount(ingDto.getSubtotalCost() != null ? ingDto.getSubtotalCost() : 0.0)
                                .imageUrl(invItem.getImageUrl() != null ? invItem.getImageUrl() : saved.getImageUrl())
                                .build();
                        outGoingInventoryRepository.save(outgoing);
                        log.info("Recorded SOLD inventory transaction for ingredient '{}' (ID: {}): consumed {} {}, recipe: '{}'",
                                invItem.getName(), invItem.getId(), outgoing.getUnitSize(), outgoing.getUnitType(), saved.getName());
                    }
                }
            }
        }

        return mapToResponse(saved);
    }

    @Override
    @Transactional
    public RecipeResponse updateRecipe(Long id, RecipeRequest request, MultipartFile image) {
        Long kitchenId = kitchenContextService.getCurrentKitchenId();
        Recipe recipe = recipeRepository.findByIdAndKitchenId(id, kitchenId)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Recipe not found"));

        String name = request.getName() != null ? request.getName().trim() : "";
        if (!name.isEmpty()) {
            recipe.setName(name);
        }
        if (request.getDescription() != null) {
            recipe.setDescription(request.getDescription().trim());
        }
        if (request.getIsActive() != null) {
            recipe.setIsActive(request.getIsActive());
        }
        if (request.getTotalCost() != null) {
            recipe.setTotalCost(request.getTotalCost());
        }
        if (request.getYieldVolume() != null && request.getYieldVolume() > 0) {
            recipe.setYieldVolume(request.getYieldVolume());
        }
        if (request.getUnit() != null && !request.getUnit().trim().isEmpty()) {
            recipe.setUnit(request.getUnit().trim());
        }
        if (request.getCurrentStock() != null) {
            recipe.setCurrentStock(request.getCurrentStock());
        }
        if (recipe.getYieldVolume() != null && recipe.getYieldVolume() > 0 && recipe.getTotalCost() != null) {
            recipe.setCostPerUnit(Math.round((recipe.getTotalCost() / recipe.getYieldVolume()) * 100.0) / 100.0);
        }

        if (image != null && !image.isEmpty()) {
            recipe.setImageUrl(saveImage(image));
        } else if (request.getImageUrl() != null && !request.getImageUrl().isEmpty()) {
            recipe.setImageUrl(request.getImageUrl());
        }

        // Update ingredients
        if (request.getIngredients() != null) {
            recipe.getIngredients().clear();
            for (RecipeIngredientDto ingDto : request.getIngredients()) {
                RecipeIngredient ing = RecipeIngredient.builder()
                        .recipe(recipe)
                        .inventoryItemId(ingDto.getInventoryItemId())
                        .ingredientName(ingDto.getIngredientName() != null ? ingDto.getIngredientName().trim() : "")
                        .startingStock(ingDto.getStartingStock() != null ? ingDto.getStartingStock() : 0.0)
                        .remainingStock(ingDto.getRemainingStock() != null ? ingDto.getRemainingStock() : 0.0)
                        .consumedUnits(ingDto.getConsumedUnits() != null ? ingDto.getConsumedUnits() : 0.0)
                        .unit(ingDto.getUnit() != null ? ingDto.getUnit().trim() : "gm")
                        .costPerUnit(ingDto.getCostPerUnit() != null ? ingDto.getCostPerUnit() : 0.0)
                        .subtotalCost(ingDto.getSubtotalCost() != null ? ingDto.getSubtotalCost() : 0.0)
                        .build();
                recipe.getIngredients().add(ing);
            }
        }

        // Update variants
        if (request.getVariants() != null) {
            recipe.getVariants().clear();
            for (RecipeVariantDto varDto : request.getVariants()) {
                RecipeVariant variant = RecipeVariant.builder()
                        .recipe(recipe)
                        .variantName(varDto.getVariantName() != null ? varDto.getVariantName().trim() : "")
                        .recipeUnits(varDto.getRecipeUnits() != null ? varDto.getRecipeUnits() : 1.0)
                        .variantCost(varDto.getVariantCost() != null ? varDto.getVariantCost() : 0.0)
                        .sellingPrice(varDto.getSellingPrice())
                        .build();
                recipe.getVariants().add(variant);
            }
        }

        Recipe updated = recipeRepository.save(recipe);

        // Deduct newly added ingredients from inventory and record Sold outgoing inventory transactions
        if (request.getIngredients() != null) {
            for (RecipeIngredientDto ingDto : request.getIngredients()) {
                if (ingDto.getId() == null && ingDto.getInventoryItemId() != null && ingDto.getConsumedUnits() != null && ingDto.getConsumedUnits() > 0) {
                    java.util.Optional<com.kitchen.backend.entity.InventoryItem> invItemOpt = inventoryItemRepository.findById(ingDto.getInventoryItemId());
                    if (invItemOpt.isPresent()) {
                        com.kitchen.backend.entity.InventoryItem invItem = invItemOpt.get();
                        OutGoingInventory outgoing = OutGoingInventory.builder()
                                .kitchenId(kitchenId)
                                .timestamp(LocalDateTime.now())
                                .transactionType(TransactionType.Sold)
                                .category(invItem.getCategory())
                                .item(invItem)
                                .unitSize(ingDto.getConsumedUnits())
                                .unitType(UnitType.fromString(ingDto.getUnit()))
                                .amount(ingDto.getSubtotalCost() != null ? ingDto.getSubtotalCost() : 0.0)
                                .imageUrl(invItem.getImageUrl() != null ? invItem.getImageUrl() : updated.getImageUrl())
                                .build();
                        outGoingInventoryRepository.save(outgoing);
                        log.info("Recorded SOLD inventory transaction for newly added ingredient '{}' (ID: {}): consumed {} {}, recipe: '{}'",
                                invItem.getName(), invItem.getId(), outgoing.getUnitSize(), outgoing.getUnitType(), updated.getName());
                    }
                }
            }
        }

        return mapToResponse(updated);
    }

    @Override
    @Transactional
    public ApiResponse toggleRecipeStatus(Long id) {
        Long kitchenId = kitchenContextService.getCurrentKitchenId();
        Recipe recipe = recipeRepository.findByIdAndKitchenId(id, kitchenId)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Recipe not found"));

        boolean newStatus = (recipe.getIsActive() == null) || !recipe.getIsActive();
        recipe.setIsActive(newStatus);
        recipeRepository.save(recipe);

        return ApiResponse.builder()
                .statusCode(HttpStatus.OK.value())
                .message("Recipe marked as " + (newStatus ? "Active" : "Inactive"))
                .build();
    }

    @Override
    @Transactional
    public ApiResponse deleteRecipe(Long id) {
        Long kitchenId = kitchenContextService.getCurrentKitchenId();
        Recipe recipe = recipeRepository.findByIdAndKitchenId(id, kitchenId)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Recipe not found"));

        recipeRepository.delete(recipe);
        return ApiResponse.builder()
                .statusCode(HttpStatus.OK.value())
                .message("Recipe deleted successfully")
                .build();
    }

    private RecipeResponse mapToResponse(Recipe recipe) {
        List<RecipeIngredientDto> ingDtos = recipe.getIngredients() != null
                ? recipe.getIngredients().stream().map(ing -> RecipeIngredientDto.builder()
                        .id(ing.getId())
                        .inventoryItemId(ing.getInventoryItemId())
                        .ingredientName(ing.getIngredientName())
                        .startingStock(ing.getStartingStock())
                        .remainingStock(ing.getRemainingStock())
                        .consumedUnits(ing.getConsumedUnits())
                        .unit(ing.getUnit())
                        .costPerUnit(ing.getCostPerUnit())
                        .subtotalCost(ing.getSubtotalCost())
                        .build()).collect(Collectors.toList())
                : new ArrayList<>();

        List<RecipeVariantDto> varDtos = recipe.getVariants() != null
                ? recipe.getVariants().stream().map(v -> RecipeVariantDto.builder()
                        .id(v.getId())
                        .variantName(v.getVariantName())
                        .recipeUnits(v.getRecipeUnits())
                        .variantCost(v.getVariantCost())
                        .sellingPrice(v.getSellingPrice())
                        .build()).collect(Collectors.toList())
                : new ArrayList<>();

        return RecipeResponse.builder()
                .id(recipe.getId())
                .kitchenId(recipe.getKitchenId())
                .name(recipe.getName())
                .description(recipe.getDescription())
                .imageUrl(recipe.getImageUrl())
                .totalCost(recipe.getTotalCost())
                .yieldVolume(recipe.getYieldVolume())
                .unit(recipe.getUnit())
                .currentStock(recipe.getCurrentStock())
                .costPerUnit(recipe.getCostPerUnit())
                .isActive(recipe.getIsActive())
                .ingredients(ingDtos)
                .variants(varDtos)
                .createdAt(recipe.getCreatedAt())
                .updatedAt(recipe.getUpdatedAt())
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

            try (InputStream in = image.getInputStream()) {
                Files.copy(in, destinationFile.toPath(), StandardCopyOption.REPLACE_EXISTING);
            }

            File rootUploads = new File("frontend/public/uploads/").getAbsoluteFile();
            if (rootUploads.exists() && !rootUploads.equals(uploadDirFile)) {
                try (InputStream in2 = image.getInputStream()) {
                    File rootDestFile = new File(rootUploads, filename).getAbsoluteFile();
                    Files.copy(in2, rootDestFile.toPath(), StandardCopyOption.REPLACE_EXISTING);
                } catch (Exception ignored) {}
            }

            return "/uploads/" + filename;
        } catch (Exception e) {
            log.error("Failed to save recipe image", e);
            throw new ResponseStatusException(HttpStatus.INTERNAL_SERVER_ERROR, "Failed to save recipe image: " + e.getMessage());
        }
    }

    @Override
    @Transactional
    public RecipeTransactionResponse recordTransaction(Long recipeId, RecipeTransactionRequest request) {
        Long kitchenId = kitchenContextService.getCurrentKitchenId();
        Recipe recipe = recipeRepository.findByIdAndKitchenId(recipeId, kitchenId)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Recipe not found"));

        String type = request.getTransactionType() != null ? request.getTransactionType().trim().toUpperCase() : "SOLD";
        Double units = request.getUnits() != null ? request.getUnits() : 0.0;
        Double amount = request.getAmount();
        if (amount == null || amount <= 0) {
            double unitRate = recipe.getCostPerUnit() != null && recipe.getCostPerUnit() > 0
                    ? recipe.getCostPerUnit()
                    : (recipe.getTotalCost() != null ? recipe.getTotalCost() : 0.0);
            amount = units * unitRate;
        }

        LocalDateTime txTimestamp = LocalDateTime.now();
        if (request.getDate() != null && !request.getDate().trim().isEmpty()) {
            try {
                String dStr = request.getDate().trim();
                if (dStr.length() == 10) {
                    txTimestamp = java.time.LocalDate.parse(dStr).atStartOfDay();
                } else {
                    txTimestamp = LocalDateTime.parse(dStr);
                }
            } catch (Exception ignored) {}
        }

        // Live update recipe stock level and unit type
        if (request.getUnit() != null && !request.getUnit().trim().isEmpty()) {
            recipe.setUnit(request.getUnit().trim());
        }

        double currentStock = recipe.getCurrentStock() != null ? recipe.getCurrentStock() : 0.0;
        if ("INCOMING".equals(type) || "PRODUCED".equals(type)) {
            type = "INCOMING";
            recipe.setCurrentStock(Math.round((currentStock + units) * 100.0) / 100.0);
        } else {
            recipe.setCurrentStock(Math.max(0.0, Math.round((currentStock - units) * 100.0) / 100.0));
        }
        recipeRepository.save(recipe);

        com.kitchen.backend.entity.RecipeTransaction tx = com.kitchen.backend.entity.RecipeTransaction.builder()
                .kitchenId(kitchenId)
                .recipeId(recipe.getId())
                .recipeName(recipe.getName())
                .transactionType(type)
                .units(units)
                .amount(Math.round(amount * 100.0) / 100.0)
                .unit(request.getUnit() != null && !request.getUnit().trim().isEmpty() ? request.getUnit().trim() : recipe.getUnit())
                .notes(request.getNotes())
                .timestamp(txTimestamp)
                .build();

        com.kitchen.backend.entity.RecipeTransaction saved = recipeTransactionRepository.save(tx);
        return mapToTxResponse(saved);
    }

    @Override
    @Transactional(readOnly = true)
    public List<RecipeTransactionResponse> getRecipeTransactions(Long recipeId) {
        Long kitchenId = kitchenContextService.getCurrentKitchenId();
        List<com.kitchen.backend.entity.RecipeTransaction> list = recipeTransactionRepository.findByRecipeIdAndKitchenIdOrderByTimestampDesc(recipeId, kitchenId);
        return list.stream().map(this::mapToTxResponse).collect(Collectors.toList());
    }

    @Override
    @Transactional(readOnly = true)
    public List<RecipeTransactionResponse> getAllRecipeTransactions() {
        Long kitchenId = kitchenContextService.getCurrentKitchenId();
        List<com.kitchen.backend.entity.RecipeTransaction> list = recipeTransactionRepository.findByKitchenIdOrderByTimestampDesc(kitchenId);
        return list.stream().map(this::mapToTxResponse).collect(Collectors.toList());
    }

    private RecipeTransactionResponse mapToTxResponse(com.kitchen.backend.entity.RecipeTransaction tx) {
        return RecipeTransactionResponse.builder()
                .id(tx.getId())
                .kitchenId(tx.getKitchenId())
                .recipeId(tx.getRecipeId())
                .recipeName(tx.getRecipeName())
                .transactionType(tx.getTransactionType())
                .units(tx.getUnits())
                .amount(tx.getAmount())
                .unit(tx.getUnit())
                .orderId(tx.getOrderId())
                .orderNumber(tx.getOrderNumber())
                .notes(tx.getNotes())
                .timestamp(tx.getTimestamp())
                .build();
    }
}
