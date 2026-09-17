package com.kitchen.backend.service.impl;

import com.kitchen.backend.dto.*;
import com.kitchen.backend.entity.*;
import com.kitchen.backend.repository.*;
import com.kitchen.backend.service.InventoryService;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.web.server.ResponseStatusException;

import java.time.LocalDate;
import java.util.List;
import java.util.Optional;
import java.util.stream.Collectors;

@Service
public class InventoryServiceImpl implements InventoryService {

    @Autowired
    private InventoryCategoryRepository categoryRepository;

    @Autowired
    private InventoryItemRepository itemRepository;

    @Autowired
    private com.kitchen.backend.service.KitchenContextService kitchenContextService;

    @Override
    public ApiResponse addCategory(CategoryRequest request) {
        Long kitchenId = kitchenContextService.getCurrentKitchenId();
        String name = request.getName().trim();
        
        Optional<InventoryCategory> existingCategory = categoryRepository.findByNameAndKitchenId(name, kitchenId);
        if (existingCategory.isPresent()) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Category already exists");
        }

        InventoryCategory category = InventoryCategory.builder()
                .kitchenId(kitchenId)
                .name(name)
                .build();

        categoryRepository.save(category);

        return ApiResponse.builder()
                .statusCode(200)
                .message("Inventory Category created successfully")
                .build();
    }

    @Override
    public ApiResponse addItem(ItemRequest request) {
        Long kitchenId = kitchenContextService.getCurrentKitchenId();
        Long categoryId = request.getInventoryCategoryID();
        String name = request.getName().trim();

        // 1. Fetch Category
        InventoryCategory category = categoryRepository.findById(categoryId)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Inventory Category not found"));

        // 2. Check for duplicate name in same category
        Optional<InventoryItem> existingItem = itemRepository.findByKitchenIdAndCategoryIdAndName(kitchenId, categoryId, name);
        if (existingItem.isPresent()) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Inventory item already exists in this category");
        }

        // 3. Save Item
        InventoryItem item = InventoryItem.builder()
                .kitchenId(kitchenId)
                .category(category)
                .name(name)
                .build();

        itemRepository.save(item);

        return ApiResponse.builder()
                .statusCode(200)
                .message("Inventory item created successfully")
                .build();
    }

    @Override
    public ApiResponse updateItem(Long id, String name, org.springframework.web.multipart.MultipartFile image) {
        InventoryItem item = itemRepository.findById(id)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Inventory Item not found"));

        if (name != null && !name.trim().isEmpty()) {
            String trimmedName = name.trim();
            // Check duplicate if name changed
            if (!trimmedName.equalsIgnoreCase(item.getName())) {
                Optional<InventoryItem> existingItem = itemRepository.findByCategoryIdAndName(item.getCategory().getId(), trimmedName);
                if (existingItem.isPresent()) {
                    throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Another inventory item with this name already exists in this category");
                }
                item.setName(trimmedName);
            }
        }

        if (image != null && !image.isEmpty()) {
            String imageUrl = saveImage(image);
            item.setImageUrl(imageUrl);
        }

        itemRepository.save(item);

        return ApiResponse.builder()
                .statusCode(200)
                .message("Inventory item updated successfully")
                .build();
    }

    @Override
    public List<CategoryResponse> getAllCategoriesWithItems() {
        Long kitchenId = kitchenContextService.getCurrentKitchenId();
        List<InventoryCategory> categories = categoryRepository.findByKitchenId(kitchenId);
        
        return categories.stream().map(category -> {
            List<InventoryItem> items = itemRepository.findByKitchenIdAndCategoryId(kitchenId, category.getId());
            
            List<ItemResponse> itemResponses = items.stream().map(item -> 
                ItemResponse.builder()
                        .id(item.getId())
                        .name(item.getName())
                        .imageUrl(item.getImageUrl())
                        .createdAt(item.getCreatedAt())
                        .expiryDate(item.getExpiryDate())
                        .build()
            ).collect(Collectors.toList());

            return CategoryResponse.builder()
                    .id(category.getId())
                    .name(category.getName())
                    .createdAt(category.getCreatedAt())
                    .items(itemResponses)
                    .build();
        }).collect(Collectors.toList());
    }

    @Autowired
    private IncomingInventoryRepository incomingInventoryRepository;

    @Autowired
    private OutGoingInventoryRepository outGoingInventoryRepository;

    @Override
    public ApiResponse addIncomingInventory(IncomingInventoryRequest request, org.springframework.web.multipart.MultipartFile image) {
        Long kitchenId = kitchenContextService.getCurrentKitchenId();
        // 1. Fetch Category
        InventoryCategory category = categoryRepository.findById(request.getInventoryCategoryId())
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Inventory Category not found"));

        // 2. Fetch Item
        InventoryItem item = itemRepository.findById(request.getInventoryItemId())
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Inventory Item not found"));

        // 3. Save Image
        String imageUrl = saveImage(image);

        // Update item image if item doesn't have one yet
        if (item.getImageUrl() == null && imageUrl != null) {
            item.setImageUrl(imageUrl);
            itemRepository.save(item);
        }

        LocalDate expiryDate = null;
        if (request.getExpiryDate() != null && !request.getExpiryDate().trim().isEmpty()) {
            try {
                expiryDate = LocalDate.parse(request.getExpiryDate().trim());
            } catch (Exception e) {
                // Ignore parse errors
            }
        }

        if (expiryDate != null) {
            item.setExpiryDate(expiryDate);
            itemRepository.save(item);
        }

        // 4. Create entity
        IncomingInventory incoming = IncomingInventory.builder()
                .kitchenId(kitchenId)
                .timestamp(parseTimestamp(request.getIsCustomDate(), request.getTimestamp()))
                .category(category)
                .item(item)
                .unitSize(request.getUnitSize())
                .unitType(parseUnitType(request.getUnitType()))
                .amount(request.getAmount() != null ? request.getAmount() : 0.0)
                .imageUrl(imageUrl)
                .expiryDate(expiryDate)
                .build();

        incomingInventoryRepository.save(incoming);

        return ApiResponse.builder()
                .statusCode(200)
                .message("inventory added successfully")
                .build();
    }

    @Override
    public ApiResponse addOutgoingInventory(OutgoingInventoryRequest request, org.springframework.web.multipart.MultipartFile image) {
        Long kitchenId = kitchenContextService.getCurrentKitchenId();
        // 1. Fetch Category
        InventoryCategory category = categoryRepository.findById(request.getInventoryCategoryId())
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Inventory Category not found"));

        // 2. Fetch Item
        InventoryItem item = itemRepository.findById(request.getInventoryItemId())
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Inventory Item not found"));

        // 3. Save Image
        String imageUrl = saveImage(image);

        // 4. Create entity
        OutGoingInventory outgoing = OutGoingInventory.builder()
                .kitchenId(kitchenId)
                .timestamp(parseTimestamp(request.getIsCustomDate(), request.getTimestamp()))
                .transactionType(parseTransactionType(request.getTransactionType()))
                .category(category)
                .item(item)
                .unitSize(request.getUnitSize())
                .unitType(parseUnitType(request.getUnitType()))
                .amount(request.getAmount() != null ? request.getAmount() : 0.0)
                .imageUrl(imageUrl)
                .build();

        outGoingInventoryRepository.save(outgoing);

        return ApiResponse.builder()
                .statusCode(200)
                .message("sold inventory added successfully")
                .build();
    }

    private UnitType parseUnitType(String typeStr) {
        return UnitType.fromString(typeStr);
    }

    private TransactionType parseTransactionType(String typeStr) {
        if (typeStr == null) {
            return TransactionType.Sold;
        }
        String sanitized = typeStr.trim().replace(" ", "_");
        for (TransactionType type : TransactionType.values()) {
            if (type.name().equalsIgnoreCase(sanitized)) {
                return type;
            }
        }
        return TransactionType.Sold;
    }

    private java.time.LocalDateTime parseTimestamp(String isCustomDate, String timestamp) {
        if ("true".equalsIgnoreCase(isCustomDate) && timestamp != null && !timestamp.trim().isEmpty()) {
            try {
                if (timestamp.contains("T")) {
                    return java.time.LocalDateTime.parse(timestamp);
                } else if (timestamp.contains(" ")) {
                    return java.time.LocalDateTime.parse(timestamp, java.time.format.DateTimeFormatter.ofPattern("yyyy-MM-dd HH:mm:ss"));
                } else {
                    return java.time.LocalDate.parse(timestamp).atStartOfDay();
                }
            } catch (Exception e) {
                return java.time.LocalDateTime.now();
            }
        }
        return java.time.LocalDateTime.now();
    }

    private String saveImage(org.springframework.web.multipart.MultipartFile image) {
        if (image == null || image.isEmpty()) {
            return null;
        }
        try {
            java.io.File uploadDirFile = new java.io.File("../frontend/public/uploads/").getAbsoluteFile();
            if (!uploadDirFile.exists()) {
                uploadDirFile.mkdirs();
            }

            String originalFilename = image.getOriginalFilename();
            String fileExtension = "";
            if (originalFilename != null && originalFilename.contains(".")) {
                fileExtension = originalFilename.substring(originalFilename.lastIndexOf("."));
            }
            String filename = java.util.UUID.randomUUID().toString() + fileExtension;
            java.io.File destinationFile = new java.io.File(uploadDirFile, filename).getAbsoluteFile();
            image.transferTo(destinationFile);

            return "/uploads/" + filename;
        } catch (Exception e) {
            throw new ResponseStatusException(HttpStatus.INTERNAL_SERVER_ERROR, "Failed to save upload image: " + e.getMessage());
        }
    }

    @Override
    public List<IncomingInventoryResponse> getAllIncomingInventory() {
        Long kitchenId = kitchenContextService.getCurrentKitchenId();
        List<IncomingInventory> list = incomingInventoryRepository.findByKitchenId(kitchenId);
        return list.stream().map(in -> IncomingInventoryResponse.builder()
                .id(in.getId())
                .timestamp(in.getTimestamp())
                .categoryId(in.getCategory().getId())
                .categoryName(in.getCategory().getName())
                .itemId(in.getItem().getId())
                .itemName(in.getItem().getName())
                .unitSize(in.getUnitSize())
                .unitType(in.getUnitType())
                .amount(in.getAmount())
                .imageUrl(in.getImageUrl())
                .expiryDate(in.getExpiryDate())
                .build()
        ).collect(Collectors.toList());
    }

    @Override
    public List<OutgoingInventoryResponse> getAllOutgoingInventory() {
        Long kitchenId = kitchenContextService.getCurrentKitchenId();
        List<OutGoingInventory> list = outGoingInventoryRepository.findByKitchenId(kitchenId);
        return list.stream().map(out -> OutgoingInventoryResponse.builder()
                .id(out.getId())
                .timestamp(out.getTimestamp())
                .transactionType(out.getTransactionType().name())
                .categoryId(out.getCategory().getId())
                .categoryName(out.getCategory().getName())
                .itemId(out.getItem().getId())
                .itemName(out.getItem().getName())
                .unitSize(out.getUnitSize())
                .unitType(out.getUnitType())
                .amount(out.getAmount())
                .imageUrl(out.getImageUrl())
                .orderId(out.getOrder() != null ? out.getOrder().getId() : null)
                .platform(out.getOrder() != null ? out.getOrder().getOrderMode() : null)
                .build()
        ).collect(Collectors.toList());
    }

    @Override
    public List<OutgoingInventoryResponse> getOutgoingInventoryByType(String type) {
        Long kitchenId = kitchenContextService.getCurrentKitchenId();
        String formatted = type.trim().replace(" ", "_").toLowerCase();
        TransactionType tType;
        if (formatted.equals("sold")) {
            tType = TransactionType.Sold;
        } else if (formatted.equals("expired")) {
            tType = TransactionType.Expired;
        } else if (formatted.equals("family_eaten")) {
            tType = TransactionType.Family_Eaten;
        } else if (formatted.equals("wastage")) {
            tType = TransactionType.Wastage;
        } else {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Invalid transaction type: " + type);
        }

        List<OutGoingInventory> list = outGoingInventoryRepository.findByKitchenIdAndTransactionType(kitchenId, tType);
        return list.stream().map(out -> OutgoingInventoryResponse.builder()
                .id(out.getId())
                .timestamp(out.getTimestamp())
                .transactionType(out.getTransactionType().name())
                .categoryId(out.getCategory().getId())
                .categoryName(out.getCategory().getName())
                .itemId(out.getItem().getId())
                .itemName(out.getItem().getName())
                .unitSize(out.getUnitSize())
                .unitType(out.getUnitType())
                .amount(out.getAmount())
                .imageUrl(out.getImageUrl())
                .orderId(out.getOrder() != null ? out.getOrder().getId() : null)
                .platform(out.getOrder() != null ? out.getOrder().getOrderMode() : null)
                .build()
        ).collect(Collectors.toList());
    }
}
