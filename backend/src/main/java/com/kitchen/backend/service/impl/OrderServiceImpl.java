package com.kitchen.backend.service.impl;

import com.kitchen.backend.dto.ApiResponse;
import com.kitchen.backend.dto.OrderCoverDto;
import com.kitchen.backend.dto.OrderCreateRequest;
import com.kitchen.backend.dto.OrderItemDto;
import com.kitchen.backend.dto.OrderResponse;
import com.kitchen.backend.entity.*;
import com.kitchen.backend.repository.*;
import com.kitchen.backend.service.OrderService;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;

import java.time.LocalDate;
import java.time.LocalDateTime;
import java.time.LocalTime;
import java.time.format.DateTimeFormatter;
import java.util.ArrayList;
import java.util.List;
import java.util.Optional;
import java.util.stream.Collectors;

@Service
public class OrderServiceImpl implements OrderService {

    private String serializeCoverItems(List<OrderCoverDto> covers) {
        if (covers == null || covers.isEmpty()) return null;
        StringBuilder sb = new StringBuilder("[");
        for (int i = 0; i < covers.size(); i++) {
            OrderCoverDto c = covers.get(i);
            if (i > 0) sb.append(",");
            String safeName = c.getPackagingName() != null ? c.getPackagingName().replace("\"", "\\\"") : "";
            sb.append("{")
              .append("\"packagingId\":").append(c.getPackagingId() != null ? c.getPackagingId() : 0).append(",")
              .append("\"packagingName\":\"").append(safeName).append("\",")
              .append("\"price\":").append(c.getPrice() != null ? c.getPrice() : 0.0).append(",")
              .append("\"quantity\":").append(c.getQuantity() != null ? c.getQuantity() : 1)
              .append("}");
        }
        sb.append("]");
        return sb.toString();
    }

    private List<OrderCoverDto> deserializeCoverItems(String json) {
        List<OrderCoverDto> list = new ArrayList<>();
        if (json == null || json.trim().isEmpty() || !json.contains("{")) return list;
        try {
            java.util.regex.Pattern p = java.util.regex.Pattern.compile("\\{([^}]+)\\}");
            java.util.regex.Matcher m = p.matcher(json);
            while (m.find()) {
                String objContent = m.group(1);
                Long pkgId = null;
                String pkgName = null;
                Double price = null;
                Integer quantity = null;

                for (String part : objContent.split(",")) {
                    String[] kv = part.split(":", 2);
                    if (kv.length == 2) {
                        String key = kv[0].replaceAll("[\"\\s]", "");
                        String val = kv[1].replaceAll("^[\"\\s]+|[\"\\s]+$", "");
                        if ("packagingId".equalsIgnoreCase(key)) {
                            try { pkgId = Long.parseLong(val); } catch (Exception ignored) {}
                        } else if ("packagingName".equalsIgnoreCase(key)) {
                            pkgName = val.replace("\\\"", "\"");
                        } else if ("price".equalsIgnoreCase(key)) {
                            try { price = Double.parseDouble(val); } catch (Exception ignored) {}
                        } else if ("quantity".equalsIgnoreCase(key)) {
                            try { quantity = Integer.parseInt(val); } catch (Exception ignored) {}
                        }
                    }
                }
                if (pkgName != null || pkgId != null) {
                    list.add(OrderCoverDto.builder()
                            .packagingId(pkgId)
                            .packagingName(pkgName)
                            .price(price != null ? price : 0.0)
                            .quantity(quantity != null && quantity > 0 ? quantity : 1)
                            .build());
                }
            }
        } catch (Exception ignored) {}
        return list;
    }

    @Autowired
    private RestaurantOrderRepository orderRepository;

    @Autowired
    private com.kitchen.backend.service.KitchenContextService kitchenContextService;

    @Autowired
    private RestaurantOrderItemRepository orderItemRepository;

    @Autowired
    private LinkFoodItemInventoryRepository linkFoodItemInventoryRepository;

    @Autowired
    private LinkFoodItemVariantInventoryRepository linkFoodItemVariantInventoryRepository;

    @Autowired
    private LinkFoodItemPackagingRepository linkFoodItemPackagingRepository;

    @Autowired
    private LinkFoodItemVariantPackagingRepository linkFoodItemVariantPackagingRepository;

    @Autowired
    private FoodItemVariantRepository foodItemVariantRepository;

    @Autowired
    private PackagingItemRepository packagingItemRepository;

    @Autowired
    private FoodItemRepository foodItemRepository;

    @Autowired
    private OutGoingInventoryRepository outGoingInventoryRepository;

    @Autowired
    private com.kitchen.backend.repository.LinkFoodItemRecipeRepository linkFoodItemRecipeRepository;

    @Autowired
    private com.kitchen.backend.repository.RecipeTransactionRepository recipeTransactionRepository;

    @Autowired
    private com.kitchen.backend.repository.RecipeRepository recipeRepository;

    @Override
    @Transactional
    public OrderResponse createOrder(OrderCreateRequest request) {
        Long kitchenId = kitchenContextService.getCurrentKitchenId();
        if (kitchenId == null) {
            kitchenId = 1L;
        }
        LocalDateTime orderDateTime = request.getCreatedAt() != null ? request.getCreatedAt() : LocalDateTime.now();

        // Generate unique order number: ddMMyyyy + zero-padded sequence (e.g., 1309202601)
        LocalDate today = orderDateTime.toLocalDate();
        String datePart = today.format(DateTimeFormatter.ofPattern("ddMMyyyy"));

        List<String> existingNumbers = orderRepository.findOrderNumbersByPrefix(datePart + "%");
        int nextSeq = 1;
        if (existingNumbers != null) {
            for (String num : existingNumbers) {
                if (num != null && num.startsWith(datePart) && num.length() > datePart.length()) {
                    try {
                        int seq = Integer.parseInt(num.substring(datePart.length()));
                        if (seq >= nextSeq) {
                            nextSeq = seq + 1;
                        }
                    } catch (NumberFormatException ignored) {}
                }
            }
        }

        String orderNumber = String.format("%s%02d", datePart, nextSeq);
        while (orderRepository.findByOrderNumber(orderNumber).isPresent()) {
            nextSeq++;
            orderNumber = String.format("%s%02d", datePart, nextSeq);
        }

        List<OrderCoverDto> requestCovers = request.getCoverItems();
        if ((requestCovers == null || requestCovers.isEmpty()) && request.getCoverPackagingId() != null) {
            requestCovers = new ArrayList<>();
            requestCovers.add(OrderCoverDto.builder()
                    .packagingId(request.getCoverPackagingId())
                    .packagingName(request.getCoverPackagingName())
                    .price(request.getCoverPackagingPrice())
                    .quantity(1)
                    .build());
        }

        String coverJson = serializeCoverItems(requestCovers);
        Long summaryCoverId = (requestCovers != null && !requestCovers.isEmpty()) ? requestCovers.get(0).getPackagingId() : request.getCoverPackagingId();
        String summaryCoverName = null;
        Double summaryCoverPrice = 0.0;
        if (requestCovers != null && !requestCovers.isEmpty()) {
            summaryCoverName = requestCovers.stream()
                    .map(c -> c.getPackagingName() + (c.getQuantity() != null && c.getQuantity() > 1 ? " x" + c.getQuantity() : ""))
                    .collect(Collectors.joining(", "));
            summaryCoverPrice = requestCovers.stream()
                    .mapToDouble(c -> (c.getPrice() != null ? c.getPrice() : 0.0) * (c.getQuantity() != null && c.getQuantity() > 0 ? c.getQuantity() : 1))
                    .sum();
        } else {
            summaryCoverName = request.getCoverPackagingName();
            summaryCoverPrice = request.getCoverPackagingPrice();
        }

        String initialStatus = (request.getStatus() != null && !request.getStatus().trim().isEmpty())
                ? request.getStatus().trim().toUpperCase()
                : "PLACED";

        RestaurantOrder order = RestaurantOrder.builder()
                .kitchenId(kitchenId)
                .orderNumber(orderNumber)
                .externalOrderId(request.getExternalOrderId() != null && !request.getExternalOrderId().trim().isEmpty() ? request.getExternalOrderId().trim() : null)
                .orderMode(request.getOrderMode() != null ? request.getOrderMode() : "Offline")
                .status(initialStatus)
                .subtotal(request.getSubtotal() != null ? request.getSubtotal() : 0.0)
                .tax(request.getTax() != null ? request.getTax() : 0.0)
                .discount(request.getDiscount() != null ? request.getDiscount() : 0.0)
                .totalAmount(request.getTotalAmount() != null ? request.getTotalAmount() : 0.0)
                .totalProfit(request.getTotalProfit() != null ? request.getTotalProfit() : 0.0)
                .notes(request.getNotes())
                .customerName(request.getCustomerName())
                .customerPhone(request.getCustomerPhone())
                .customerAddress(request.getCustomerAddress())
                .deliveryCharge(request.getDeliveryCharge() != null ? request.getDeliveryCharge() : 0.0)
                .restaurantDeliveryCharge(request.getRestaurantDeliveryCharge() != null ? request.getRestaurantDeliveryCharge() : 0.0)
                .coverPackagingId(summaryCoverId)
                .coverPackagingName(summaryCoverName)
                .coverPackagingPrice(summaryCoverPrice)
                .coverItemsJson(coverJson)
                .createdAt(orderDateTime)
                .updatedAt(orderDateTime)
                .orderItems(new ArrayList<>())
                .build();

        RestaurantOrder savedOrder = orderRepository.save(order);

        // Deduct cover packaging stock for each selected cover
        if (requestCovers != null && !requestCovers.isEmpty()) {
            for (OrderCoverDto cov : requestCovers) {
                if (cov.getPackagingId() != null) {
                    PackagingItem coverItem = packagingItemRepository.findById(cov.getPackagingId()).orElse(null);
                    if (coverItem != null) {
                        int q = cov.getQuantity() != null && cov.getQuantity() > 0 ? cov.getQuantity() : 1;
                        double currentStock = coverItem.getCurrentStock() != null ? coverItem.getCurrentStock() : 0.0;
                        double totalUsed = coverItem.getTotalUsed() != null ? coverItem.getTotalUsed() : 0.0;
                        double newStock = Math.max(0.0, currentStock - q);
                        coverItem.setCurrentStock(newStock);
                        coverItem.setTotalUsed(totalUsed + q);
                        if (coverItem.getStockReminder() != null && newStock <= coverItem.getStockReminder()) {
                            coverItem.setAlarmDismissed(false);
                        }
                        coverItem.setUpdatedAt(orderDateTime);
                        packagingItemRepository.save(coverItem);
                    }
                }
            }
        }

        if (request.getItems() != null && !request.getItems().isEmpty()) {
            for (OrderItemDto itemDto : request.getItems()) {
                int qty = itemDto.getQuantity() != null && itemDto.getQuantity() > 0 ? itemDto.getQuantity() : 1;

                String itemImg = itemDto.getImageUrl();
                if (itemImg == null || itemImg.trim().isEmpty() || itemImg.contains("unsplash.com")) {
                    if (itemDto.getFoodItemId() != null && itemDto.getFoodItemId() > 0) {
                        FoodItem foodItem = foodItemRepository.findById(itemDto.getFoodItemId()).orElse(null);
                        if (foodItem != null && foodItem.getImageUrl() != null && !foodItem.getImageUrl().trim().isEmpty()) {
                            itemImg = foodItem.getImageUrl();
                        }
                    }
                }

                RestaurantOrderItem item = RestaurantOrderItem.builder()
                        .order(savedOrder)
                        .foodItemId(itemDto.getFoodItemId() != null ? itemDto.getFoodItemId() : 0L)
                        .foodItemName(itemDto.getFoodItemName() != null ? itemDto.getFoodItemName() : "Item")
                        .variantId(itemDto.getVariantId())
                        .variantName(itemDto.getVariantName())
                        .imageUrl(itemImg)
                        .foodType(itemDto.getFoodType())
                        .quantity(qty)
                        .unitPrice(itemDto.getUnitPrice() != null ? itemDto.getUnitPrice() : 0.0)
                        .totalPrice(itemDto.getTotalPrice() != null ? itemDto.getTotalPrice() : 0.0)
                        .profitAmount(itemDto.getProfitAmount() != null ? itemDto.getProfitAmount() : 0.0)
                        .build();

                savedOrder.getOrderItems().add(item);

                // Inventory & Packaging Deductions
                processDeductions(savedOrder, itemDto, qty);
            }
            orderRepository.save(savedOrder);
        }

        return mapToOrderResponse(savedOrder);
    }

    private void processDeductions(RestaurantOrder order, OrderItemDto itemDto, int quantity) {
        LocalDateTime deductionTime = (order.getCreatedAt() != null) ? order.getCreatedAt() : LocalDateTime.now();
        Long foodItemId = itemDto.getFoodItemId();
        String variantName = itemDto.getVariantName();
        Long variantId = itemDto.getVariantId();

        boolean isVariant = (variantId != null) || (variantName != null && !variantName.trim().isEmpty());
        FoodItemVariant variant = null;

        if (isVariant) {
            if (variantId != null) {
                variant = foodItemVariantRepository.findById(variantId).orElse(null);
            }
            if (variant == null && foodItemId != null && variantName != null) {
                List<FoodItemVariant> variants = foodItemVariantRepository.findByFoodItemId(foodItemId);
                variant = variants.stream()
                        .filter(v -> v.getVariantName().equalsIgnoreCase(variantName.trim()))
                        .findFirst()
                        .orElse(null);
            }

            if (variant != null) {
                // 1. Variant Ingredients -> Outgoing Inventory
                List<LinkFoodItemVariantInventory> varIngredients = linkFoodItemVariantInventoryRepository.findByVariantId(variant.getId());
                for (LinkFoodItemVariantInventory link : varIngredients) {
                    if (link.getInventoryItem() != null) {
                        double unitSizeDeduct = (link.getUnitSize() != null ? link.getUnitSize() : 0.0) * quantity;
                        double amountDeduct = (link.getAmount() != null ? link.getAmount() : 0.0) * quantity;

                        OutGoingInventory outgoing = OutGoingInventory.builder()
                                .kitchenId(order.getKitchenId())
                                .order(order)
                                .timestamp(deductionTime)
                                .transactionType(TransactionType.Sold)
                                .category(link.getInventoryItem().getCategory())
                                .item(link.getInventoryItem())
                                .unitSize(unitSizeDeduct)
                                .unitType(link.getUnitType())
                                .amount(amountDeduct)
                                .imageUrl(null)
                                .build();
                        outGoingInventoryRepository.save(outgoing);
                    }
                }

                // 2. Variant Packaging -> Deduct Stock
                List<LinkFoodItemVariantPackaging> varPackagings = linkFoodItemVariantPackagingRepository.findByVariantId(variant.getId());
                if (!varPackagings.isEmpty()) {
                    for (LinkFoodItemVariantPackaging link : varPackagings) {
                        if (link.getPackagingItem() != null) {
                            PackagingItem pkg = link.getPackagingItem();
                            double qty = (link.getQuantity() != null ? link.getQuantity() : 1.0) * quantity;
                            double currentStock = pkg.getCurrentStock() != null ? pkg.getCurrentStock() : 0.0;
                            double totalUsed = pkg.getTotalUsed() != null ? pkg.getTotalUsed() : 0.0;

                            double newStock = Math.max(0.0, currentStock - qty);
                            pkg.setCurrentStock(newStock);
                            pkg.setTotalUsed(totalUsed + qty);
                            if (pkg.getStockReminder() != null && newStock <= pkg.getStockReminder()) {
                                pkg.setAlarmDismissed(false);
                            }
                            pkg.setUpdatedAt(deductionTime);
                            packagingItemRepository.save(pkg);
                        }
                    }
                } else if (variant.getPackagingItem() != null) {
                    PackagingItem pkg = variant.getPackagingItem();
                    double usedCount = 1.0 * quantity;
                    double currentStock = pkg.getCurrentStock() != null ? pkg.getCurrentStock() : 0.0;
                    double totalUsed = pkg.getTotalUsed() != null ? pkg.getTotalUsed() : 0.0;

                    double newStock = Math.max(0.0, currentStock - usedCount);
                    pkg.setCurrentStock(newStock);
                    pkg.setTotalUsed(totalUsed + usedCount);
                    if (pkg.getStockReminder() != null && newStock <= pkg.getStockReminder()) {
                        pkg.setAlarmDismissed(false);
                    }
                    pkg.setUpdatedAt(deductionTime);
                    packagingItemRepository.save(pkg);
                }
            }
        } else if (foodItemId != null) {
            // 1. Non-variant Ingredients -> Outgoing Inventory
            List<LinkFoodItemInventory> ingredients = linkFoodItemInventoryRepository.findByFoodItemId(foodItemId);
            for (LinkFoodItemInventory link : ingredients) {
                if (link.getInventoryItem() != null) {
                    double unitSizeDeduct = (link.getUnitSize() != null ? link.getUnitSize() : 0.0) * quantity;
                    double amountDeduct = (link.getAmount() != null ? link.getAmount() : 0.0) * quantity;

                    OutGoingInventory outgoing = OutGoingInventory.builder()
                            .kitchenId(order.getKitchenId())
                            .order(order)
                            .timestamp(deductionTime)
                            .transactionType(TransactionType.Sold)
                            .category(link.getInventoryItem().getCategory())
                            .item(link.getInventoryItem())
                            .unitSize(unitSizeDeduct)
                            .unitType(link.getUnitType())
                            .amount(amountDeduct)
                            .imageUrl(null)
                            .build();
                    outGoingInventoryRepository.save(outgoing);
                }
            }

            // 2. Non-variant Packaging -> Deduct Stock
            List<LinkFoodItemPackaging> packagings = linkFoodItemPackagingRepository.findByFoodItemId(foodItemId);
            for (LinkFoodItemPackaging link : packagings) {
                if (link.getPackagingItem() != null) {
                    PackagingItem pkg = link.getPackagingItem();
                    double perItemQty = link.getQuantity() != null && link.getQuantity() > 0 ? link.getQuantity() : 1.0;
                    double usedCount = perItemQty * quantity;
                    double currentStock = pkg.getCurrentStock() != null ? pkg.getCurrentStock() : 0.0;
                    double totalUsed = pkg.getTotalUsed() != null ? pkg.getTotalUsed() : 0.0;

                    double newStock = Math.max(0.0, currentStock - usedCount);
                    pkg.setCurrentStock(newStock);
                    pkg.setTotalUsed(totalUsed + usedCount);
                    if (pkg.getStockReminder() != null && newStock <= pkg.getStockReminder()) {
                        pkg.setAlarmDismissed(false);
                    }
                    pkg.setUpdatedAt(deductionTime);
                    packagingItemRepository.save(pkg);
                }
            }
        }

        // 3. Linked Recipes -> Auto Deduct & Record Recipe Sold Transaction
        if (foodItemId != null) {
            List<com.kitchen.backend.entity.LinkFoodItemRecipe> linkedRecipes;
            if (isVariant && variant != null) {
                linkedRecipes = linkFoodItemRecipeRepository.findByVariantId(variant.getId());
            } else if (!isVariant) {
                linkedRecipes = linkFoodItemRecipeRepository.findByFoodItemIdAndVariantIsNull(foodItemId);
                if (linkedRecipes.isEmpty()) {
                    linkedRecipes = linkFoodItemRecipeRepository.findByFoodItemId(foodItemId).stream()
                            .filter(r -> r.getVariant() == null)
                            .collect(java.util.stream.Collectors.toList());
                }
            } else {
                linkedRecipes = java.util.Collections.emptyList();
            }
            for (com.kitchen.backend.entity.LinkFoodItemRecipe linkRec : linkedRecipes) {
                if (linkRec.getRecipe() != null) {
                    com.kitchen.backend.entity.Recipe recipe = linkRec.getRecipe();
                    double rawUnits = (linkRec.getRecipeUnits() != null && linkRec.getRecipeUnits() > 0 ? linkRec.getRecipeUnits() : 1.0) * quantity;
                    String linkUnit = linkRec.getUnit() != null ? linkRec.getUnit().toLowerCase().trim() : "";
                    String recUnit = recipe.getUnit() != null ? recipe.getUnit().toLowerCase().trim() : "";
                    double deductUnits = rawUnits;
                    if ((recUnit.equals("kg") || recUnit.equals("kilogram")) && (linkUnit.equals("gm") || linkUnit.equals("g"))) {
                        deductUnits = rawUnits / 1000.0;
                    } else if ((recUnit.equals("litre") || recUnit.equals("liter")) && (linkUnit.equals("ml") || linkUnit.equals("millilitre"))) {
                        deductUnits = rawUnits / 1000.0;
                    }
                    double unitCost = recipe.getCostPerUnit() != null && recipe.getCostPerUnit() > 0
                            ? recipe.getCostPerUnit()
                            : (recipe.getTotalCost() != null ? recipe.getTotalCost() : 0.0);
                    double deductAmount = deductUnits * unitCost;

                    // Decrement current stock of recipe
                    double currentStock = recipe.getCurrentStock() != null ? recipe.getCurrentStock() : 0.0;
                    recipe.setCurrentStock(Math.max(0.0, Math.round((currentStock - deductUnits) * 100.0) / 100.0));
                    recipeRepository.save(recipe);

                    com.kitchen.backend.entity.RecipeTransaction rTx = com.kitchen.backend.entity.RecipeTransaction.builder()
                            .kitchenId(order.getKitchenId())
                            .recipeId(recipe.getId())
                            .recipeName(recipe.getName())
                            .transactionType("SOLD")
                            .units(Math.round(deductUnits * 1000.0) / 1000.0)
                            .unit(recipe.getUnit() != null ? recipe.getUnit() : "kg")
                            .amount(Math.round(deductAmount * 100.0) / 100.0)
                            .orderId(order.getId())
                            .orderNumber(order.getOrderNumber())
                            .notes("Auto-deducted from Order #" + order.getOrderNumber() + " (" + itemDto.getFoodItemName() + " x" + quantity + ")")
                            .timestamp(deductionTime)
                            .build();
                    recipeTransactionRepository.save(rTx);
                }
            }
        }
    }

    private void restorePackaging(RestaurantOrderItem orderItem) {
        Long foodItemId = orderItem.getFoodItemId();
        String variantName = orderItem.getVariantName();
        Long variantId = orderItem.getVariantId();
        int quantity = orderItem.getQuantity() != null && orderItem.getQuantity() > 0 ? orderItem.getQuantity() : 1;

        boolean isVariant = (variantId != null) || (variantName != null && !variantName.trim().isEmpty());

        if (isVariant) {
            FoodItemVariant variant = null;
            if (variantId != null) {
                variant = foodItemVariantRepository.findById(variantId).orElse(null);
            }
            if (variant == null && foodItemId != null && variantName != null) {
                List<FoodItemVariant> variants = foodItemVariantRepository.findByFoodItemId(foodItemId);
                variant = variants.stream()
                        .filter(v -> v.getVariantName().equalsIgnoreCase(variantName.trim()))
                        .findFirst()
                        .orElse(null);
            }

            if (variant != null) {
                List<LinkFoodItemVariantPackaging> varPackagings = linkFoodItemVariantPackagingRepository.findByVariantId(variant.getId());
                if (!varPackagings.isEmpty()) {
                    for (LinkFoodItemVariantPackaging link : varPackagings) {
                        if (link.getPackagingItem() != null) {
                            PackagingItem pkg = link.getPackagingItem();
                            double qty = (link.getQuantity() != null ? link.getQuantity() : 1.0) * quantity;
                            double currentStock = pkg.getCurrentStock() != null ? pkg.getCurrentStock() : 0.0;
                            double totalUsed = pkg.getTotalUsed() != null ? pkg.getTotalUsed() : 0.0;

                            pkg.setCurrentStock(currentStock + qty);
                            pkg.setTotalUsed(Math.max(0.0, totalUsed - qty));
                            pkg.setUpdatedAt(LocalDateTime.now());
                            packagingItemRepository.save(pkg);
                        }
                    }
                } else if (variant.getPackagingItem() != null) {
                    PackagingItem pkg = variant.getPackagingItem();
                    double usedCount = 1.0 * quantity;
                    double currentStock = pkg.getCurrentStock() != null ? pkg.getCurrentStock() : 0.0;
                    double totalUsed = pkg.getTotalUsed() != null ? pkg.getTotalUsed() : 0.0;

                    pkg.setCurrentStock(currentStock + usedCount);
                    pkg.setTotalUsed(Math.max(0.0, totalUsed - usedCount));
                    pkg.setUpdatedAt(LocalDateTime.now());
                    packagingItemRepository.save(pkg);
                }
            }
        } else if (foodItemId != null) {
            List<LinkFoodItemPackaging> packagings = linkFoodItemPackagingRepository.findByFoodItemId(foodItemId);
            for (LinkFoodItemPackaging link : packagings) {
                if (link.getPackagingItem() != null) {
                    PackagingItem pkg = link.getPackagingItem();
                    double perItemQty = link.getQuantity() != null && link.getQuantity() > 0 ? link.getQuantity() : 1.0;
                    double usedCount = perItemQty * quantity;
                    double currentStock = pkg.getCurrentStock() != null ? pkg.getCurrentStock() : 0.0;
                    double totalUsed = pkg.getTotalUsed() != null ? pkg.getTotalUsed() : 0.0;

                    pkg.setCurrentStock(currentStock + usedCount);
                    pkg.setTotalUsed(Math.max(0.0, totalUsed - usedCount));
                    pkg.setUpdatedAt(LocalDateTime.now());
                    packagingItemRepository.save(pkg);
                }
            }
        }
    }

    @Override
    @Transactional(readOnly = true)
    public List<OrderResponse> getAllOrders(String fromDate, String toDate) {
        Long kitchenId = kitchenContextService.getCurrentKitchenId();
        if (kitchenId == null) {
            kitchenId = 1L;
        }
        List<RestaurantOrder> orders;
        if ("ALL".equalsIgnoreCase(fromDate)) {
            orders = orderRepository.findByKitchenIdOrderByCreatedAtDesc(kitchenId);
        } else if (fromDate != null && !fromDate.trim().isEmpty() && toDate != null && !toDate.trim().isEmpty()) {
            LocalDateTime start = parseStartOfDay(fromDate);
            LocalDateTime end = parseEndOfDay(toDate);
            orders = orderRepository.findByKitchenIdAndCreatedAtBetweenOrderByCreatedAtDesc(kitchenId, start, end);
        } else if (fromDate != null && !fromDate.trim().isEmpty()) {
            LocalDateTime start = parseStartOfDay(fromDate);
            LocalDateTime end = LocalDateTime.now().toLocalDate().atTime(23, 59, 59, 999999999);
            orders = orderRepository.findByKitchenIdAndCreatedAtBetweenOrderByCreatedAtDesc(kitchenId, start, end);
        } else if (toDate != null && !toDate.trim().isEmpty()) {
            LocalDateTime start = LocalDateTime.of(2000, 1, 1, 0, 0, 0);
            LocalDateTime end = parseEndOfDay(toDate);
            orders = orderRepository.findByKitchenIdAndCreatedAtBetweenOrderByCreatedAtDesc(kitchenId, start, end);
        } else {
            LocalDateTime startOfDay = LocalDateTime.now().toLocalDate().atStartOfDay();
            LocalDateTime endOfDay = LocalDateTime.now().toLocalDate().atTime(23, 59, 59, 999999999);
            orders = orderRepository.findByKitchenIdAndCreatedAtBetweenOrderByCreatedAtDesc(kitchenId, startOfDay, endOfDay);
        }
        return orders.stream()
                .map(this::mapToOrderResponse)
                .collect(Collectors.toList());
    }

    private LocalDateTime parseStartOfDay(String dateStr) {
        try {
            return java.time.LocalDate.parse(dateStr.trim()).atStartOfDay();
        } catch (Exception e) {
            return LocalDateTime.now().toLocalDate().atStartOfDay();
        }
    }

    private LocalDateTime parseEndOfDay(String dateStr) {
        try {
            return java.time.LocalDate.parse(dateStr.trim()).atTime(23, 59, 59, 999999999);
        } catch (Exception e) {
            return LocalDateTime.now().toLocalDate().atTime(23, 59, 59, 999999999);
        }
    }

    @Override
    @Transactional(readOnly = true)
    public OrderResponse getOrderById(Long id) {
        RestaurantOrder order = orderRepository.findById(id)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Order not found with ID: " + id));
        return mapToOrderResponse(order);
    }

    @Override
    @Transactional
    public OrderResponse updateOrderStatus(Long id, String status) {
        RestaurantOrder order = orderRepository.findById(id)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Order not found with ID: " + id));

        order.setStatus(status.toUpperCase());
        order.setUpdatedAt(LocalDateTime.now());
        RestaurantOrder updated = orderRepository.save(order);
        return mapToOrderResponse(updated);
    }

    @Override
    @Transactional
    public OrderResponse updateOrderDateTime(Long id, LocalDateTime newCreatedAt) {
        RestaurantOrder order = orderRepository.findById(id)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Order not found with ID: " + id));

        order.setCreatedAt(newCreatedAt);
        order.setUpdatedAt(LocalDateTime.now());
        RestaurantOrder updated = orderRepository.save(order);

        List<OutGoingInventory> outgoingList = outGoingInventoryRepository.findByOrderId(order.getId());
        if (outgoingList != null && !outgoingList.isEmpty()) {
            for (OutGoingInventory outgoing : outgoingList) {
                outgoing.setTimestamp(newCreatedAt);
            }
            outGoingInventoryRepository.saveAll(outgoingList);
        }

        List<com.kitchen.backend.entity.RecipeTransaction> rTxList = recipeTransactionRepository.findByOrderId(order.getId());
        if (rTxList != null && !rTxList.isEmpty()) {
            for (com.kitchen.backend.entity.RecipeTransaction rTx : rTxList) {
                rTx.setTimestamp(newCreatedAt);
            }
            recipeTransactionRepository.saveAll(rTxList);
        }

        return mapToOrderResponse(updated);
    }

    @Override
    @Transactional
    public List<OrderResponse> bulkCreateOrders(List<OrderCreateRequest> requests) {
        List<OrderResponse> results = new ArrayList<>();
        if (requests == null || requests.isEmpty()) {
            return results;
        }
        for (OrderCreateRequest req : requests) {
            results.add(createOrder(req));
        }
        return results;
    }

    @Override
    @Transactional(readOnly = true)
    public List<String> getExistingExternalOrderIds() {
        Long kitchenId = kitchenContextService.getCurrentKitchenId();
        if (kitchenId == null) {
            kitchenId = 1L;
        }
        return orderRepository.findExistingExternalOrderIds(kitchenId);
    }

    @Override
    @Transactional
    public ApiResponse deleteOrder(Long id) {
        RestaurantOrder order = orderRepository.findById(id)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Order not found with ID: " + id));

        // 1. Restore packaging item stock
        if (order.getOrderItems() != null) {
            for (RestaurantOrderItem item : order.getOrderItems()) {
                restorePackaging(item);
            }
        }
        List<OrderCoverDto> savedCovers = deserializeCoverItems(order.getCoverItemsJson());
        if (!savedCovers.isEmpty()) {
            for (OrderCoverDto cov : savedCovers) {
                if (cov.getPackagingId() != null) {
                    PackagingItem coverItem = packagingItemRepository.findById(cov.getPackagingId()).orElse(null);
                    if (coverItem != null) {
                        int q = cov.getQuantity() != null && cov.getQuantity() > 0 ? cov.getQuantity() : 1;
                        double currentStock = coverItem.getCurrentStock() != null ? coverItem.getCurrentStock() : 0.0;
                        double totalUsed = coverItem.getTotalUsed() != null ? coverItem.getTotalUsed() : 0.0;
                        coverItem.setCurrentStock(currentStock + q);
                        coverItem.setTotalUsed(Math.max(0.0, totalUsed - q));
                        packagingItemRepository.save(coverItem);
                    }
                }
            }
        } else if (order.getCoverPackagingId() != null) {
            PackagingItem coverItem = packagingItemRepository.findById(order.getCoverPackagingId()).orElse(null);
            if (coverItem != null) {
                double currentStock = coverItem.getCurrentStock() != null ? coverItem.getCurrentStock() : 0.0;
                double totalUsed = coverItem.getTotalUsed() != null ? coverItem.getTotalUsed() : 0.0;
                coverItem.setCurrentStock(currentStock + 1.0);
                coverItem.setTotalUsed(Math.max(0.0, totalUsed - 1.0));
                packagingItemRepository.save(coverItem);
            }
        }

        // 2. Delete outgoing inventory records linked to this order to restore inventory stock without logging transaction
        List<OutGoingInventory> linkedOutgoing = outGoingInventoryRepository.findByOrderId(order.getId());
        if (linkedOutgoing != null && !linkedOutgoing.isEmpty()) {
            outGoingInventoryRepository.deleteAll(linkedOutgoing);
        } else if (order.getCreatedAt() != null) {
            // Fallback for legacy orders where order_id was not populated
            LocalDateTime startWindow = order.getCreatedAt().minusMinutes(2);
            LocalDateTime endWindow = order.getCreatedAt().plusMinutes(2);
            List<OutGoingInventory> legacyOutgoing = outGoingInventoryRepository.findAll().stream()
                    .filter(o -> o.getOrder() == null && o.getTransactionType() == TransactionType.Sold)
                    .filter(o -> o.getTimestamp() != null && !o.getTimestamp().isBefore(startWindow) && !o.getTimestamp().isAfter(endWindow))
                    .collect(Collectors.toList());
            if (!legacyOutgoing.isEmpty()) {
                outGoingInventoryRepository.deleteAll(legacyOutgoing);
            }
        }

        // 3. Delete the order
        orderRepository.delete(order);
        return new ApiResponse(200, "Order deleted successfully");
    }

    private OrderResponse mapToOrderResponse(RestaurantOrder order) {
        List<OrderItemDto> itemDtos = new ArrayList<>();
        if (order.getOrderItems() != null) {
            for (RestaurantOrderItem item : order.getOrderItems()) {
                itemDtos.add(OrderItemDto.builder()
                        .id(item.getId())
                        .foodItemId(item.getFoodItemId())
                        .foodItemName(item.getFoodItemName())
                        .variantId(item.getVariantId())
                        .variantName(item.getVariantName())
                        .imageUrl(item.getImageUrl())
                        .foodType(item.getFoodType())
                        .quantity(item.getQuantity())
                        .unitPrice(item.getUnitPrice())
                        .totalPrice(item.getTotalPrice())
                        .profitAmount(item.getProfitAmount())
                        .build());
            }
        }

        List<OrderCoverDto> responseCovers = deserializeCoverItems(order.getCoverItemsJson());
        if (responseCovers.isEmpty() && order.getCoverPackagingId() != null) {
            responseCovers.add(OrderCoverDto.builder()
                    .packagingId(order.getCoverPackagingId())
                    .packagingName(order.getCoverPackagingName())
                    .price(order.getCoverPackagingPrice())
                    .quantity(1)
                    .build());
        }

        return OrderResponse.builder()
                .id(order.getId())
                .orderNumber(order.getOrderNumber())
                .externalOrderId(order.getExternalOrderId())
                .orderMode(order.getOrderMode())
                .status(order.getStatus())
                .subtotal(order.getSubtotal())
                .tax(order.getTax())
                .discount(order.getDiscount())
                .totalAmount(order.getTotalAmount())
                .totalProfit(order.getTotalProfit())
                .notes(order.getNotes())
                .customerName(order.getCustomerName())
                .customerPhone(order.getCustomerPhone())
                .customerAddress(order.getCustomerAddress())
                .deliveryCharge(order.getDeliveryCharge() != null ? order.getDeliveryCharge() : 0.0)
                .restaurantDeliveryCharge(order.getRestaurantDeliveryCharge() != null ? order.getRestaurantDeliveryCharge() : 0.0)
                .coverPackagingId(order.getCoverPackagingId())
                .coverPackagingName(order.getCoverPackagingName())
                .coverPackagingPrice(order.getCoverPackagingPrice())
                .coverItems(!responseCovers.isEmpty() ? responseCovers : null)
                .createdAt(order.getCreatedAt())
                .updatedAt(order.getUpdatedAt())
                .items(itemDtos)
                .build();
    }
}