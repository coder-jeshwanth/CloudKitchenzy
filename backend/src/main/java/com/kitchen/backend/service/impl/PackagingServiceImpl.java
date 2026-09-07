package com.kitchen.backend.service.impl;

import com.kitchen.backend.dto.*;
import com.kitchen.backend.entity.PackagingItem;
import com.kitchen.backend.entity.PackagingPurchase;
import com.kitchen.backend.repository.PackagingItemRepository;
import com.kitchen.backend.repository.PackagingPurchaseRepository;
import com.kitchen.backend.service.PackagingService;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.multipart.MultipartFile;
import org.springframework.web.server.ResponseStatusException;

import java.io.File;
import java.io.InputStream;
import java.nio.file.Files;
import java.nio.file.Path;
import java.nio.file.Paths;
import java.nio.file.StandardCopyOption;
import java.time.LocalDate;
import java.time.LocalDateTime;
import java.time.LocalTime;
import java.util.List;
import java.util.Optional;
import java.util.UUID;
import java.util.stream.Collectors;

@Service
public class PackagingServiceImpl implements PackagingService {

    @Autowired
    private PackagingItemRepository packagingItemRepository;

    @Autowired
    private PackagingPurchaseRepository packagingPurchaseRepository;

    @Override
    @Transactional
    public ApiResponse addPackaging(PackagingAddRequest request, MultipartFile image) {
        String name = request.getName() != null ? request.getName().trim() : "";
        if (name.isEmpty()) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Container name is required");
        }

        Double unitSize = request.getUnitSize() != null ? request.getUnitSize() : 0.0;
        String unitType = request.getUnitType() != null ? request.getUnitType().trim() : "Piece";
        Double totalPrice = request.getTotalPrice() != null ? request.getTotalPrice() : 0.0;
        Double pricePerPiece = request.getPricePerPiece();
        if (pricePerPiece == null || pricePerPiece <= 0) {
            pricePerPiece = unitSize > 0 ? (totalPrice / unitSize) : 0.0;
        }

        LocalDateTime timestamp = parseTimestamp(request.getIsCustomDate(), request.getTimestamp());

        String imageUrl = null;
        if (image != null && !image.isEmpty()) {
            imageUrl = saveImage(image);
        }

        PackagingItem savedItem;
        Optional<PackagingItem> existing = packagingItemRepository.findByName(name);
        if (existing.isPresent()) {
            savedItem = existing.get();
        } else {
            PackagingItem item = PackagingItem.builder()
                    .name(name)
                    .unitSize(unitSize)
                    .unitType(unitType)
                    .totalPrice(0.0)
                    .pricePerPiece(pricePerPiece)
                    .currentStock(0.0)
                    .totalPurchased(0.0)
                    .totalUsed(0.0)
                    .isActive(true)
                    .imageUrl(imageUrl)
                    .build();

            savedItem = packagingItemRepository.save(item);
        }

        // Record Purchase History Transaction
        PackagingPurchase purchase = PackagingPurchase.builder()
                .packagingItem(savedItem)
                .unitSize(unitSize)
                .unitType(unitType)
                .totalPrice(totalPrice)
                .pricePerPiece(pricePerPiece)
                .imageUrl(imageUrl != null ? imageUrl : savedItem.getImageUrl())
                .timestamp(timestamp)
                .build();

        packagingPurchaseRepository.save(purchase);

        // Calculate and synchronize totals from all purchase records
        List<PackagingPurchase> allPurchases = packagingPurchaseRepository.findByPackagingItemIdOrderByTimestampDesc(savedItem.getId());
        double totalPurchasedUnits = allPurchases.stream().mapToDouble(p -> p.getUnitSize() != null ? p.getUnitSize() : 0.0).sum();
        double totalInvestedPrice = allPurchases.stream().mapToDouble(p -> p.getTotalPrice() != null ? p.getTotalPrice() : 0.0).sum();
        double totalUsedUnits = savedItem.getTotalUsed() != null ? savedItem.getTotalUsed() : 0.0;

        savedItem.setUnitSize(unitSize);
        savedItem.setUnitType(unitType);
        savedItem.setTotalPrice(totalInvestedPrice);
        savedItem.setPricePerPiece(pricePerPiece);
        savedItem.setTotalPurchased(totalPurchasedUnits);
        savedItem.setCurrentStock(Math.max(0.0, totalPurchasedUnits - totalUsedUnits));
        if (imageUrl != null) {
            savedItem.setImageUrl(imageUrl);
        }
        savedItem.setUpdatedAt(LocalDateTime.now());
        packagingItemRepository.save(savedItem);

        return ApiResponse.builder()
                .statusCode(200)
                .message("Packaging purchase saved successfully")
                .build();
    }

    @Override
    @Transactional
    public ApiResponse updatePackaging(Long id, PackagingUpdateRequest request, MultipartFile image) {
        PackagingItem item = packagingItemRepository.findById(id)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Packaging container not found"));

        if (request.getName() != null && !request.getName().trim().isEmpty()) {
            item.setName(request.getName().trim());
        }
        if (request.getUnitSize() != null) {
            item.setUnitSize(request.getUnitSize());
        }
        if (request.getUnitType() != null) {
            item.setUnitType(request.getUnitType().trim());
        }
        if (request.getTotalPrice() != null) {
            item.setTotalPrice(request.getTotalPrice());
        }
        if (request.getPricePerPiece() != null) {
            item.setPricePerPiece(request.getPricePerPiece());
        }
        if (request.getCurrentStock() != null) {
            item.setCurrentStock(request.getCurrentStock());
        }
        if (request.getIsActive() != null) {
            item.setIsActive(request.getIsActive());
        }

        if (image != null && !image.isEmpty()) {
            String imageUrl = saveImage(image);
            item.setImageUrl(imageUrl);
        }

        packagingItemRepository.save(item);

        return ApiResponse.builder()
                .statusCode(200)
                .message("Packaging container updated successfully")
                .build();
    }

    @Override
    @Transactional
    public ApiResponse toggleStatus(Long id) {
        PackagingItem item = packagingItemRepository.findById(id)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Packaging container not found"));

        item.setIsActive(!Boolean.TRUE.equals(item.getIsActive()));
        packagingItemRepository.save(item);

        return ApiResponse.builder()
                .statusCode(200)
                .message("Packaging status toggled successfully")
                .build();
    }

    @Override
    @Transactional
    public ApiResponse deletePackaging(Long id) {
        PackagingItem item = packagingItemRepository.findById(id)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Packaging container not found"));

        List<PackagingPurchase> purchases = packagingPurchaseRepository.findByPackagingItemIdOrderByTimestampDesc(id);
        if (!purchases.isEmpty()) {
            packagingPurchaseRepository.deleteAll(purchases);
        }

        packagingItemRepository.delete(item);

        return ApiResponse.builder()
                .statusCode(200)
                .message("Packaging container deleted successfully")
                .build();
    }

    @Override
    @Transactional
    public List<PackagingResponse> getAllPackaging() {
        List<PackagingItem> items = packagingItemRepository.findAllByOrderByCreatedAtDesc();
        for (PackagingItem item : items) {
            List<PackagingPurchase> purchases = packagingPurchaseRepository.findByPackagingItemIdOrderByTimestampDesc(item.getId());
            if (!purchases.isEmpty()) {
                double totalPurchasedUnits = purchases.stream().mapToDouble(p -> p.getUnitSize() != null ? p.getUnitSize() : 0.0).sum();
                double totalInvestedPrice = purchases.stream().mapToDouble(p -> p.getTotalPrice() != null ? p.getTotalPrice() : 0.0).sum();
                double totalUsedUnits = item.getTotalUsed() != null ? item.getTotalUsed() : 0.0;
                double correctStock = Math.max(0.0, totalPurchasedUnits - totalUsedUnits);

                boolean needsUpdate = false;
                if (item.getTotalPurchased() == null || Math.abs(item.getTotalPurchased() - totalPurchasedUnits) > 0.001) {
                    item.setTotalPurchased(totalPurchasedUnits);
                    needsUpdate = true;
                }
                if (item.getTotalPrice() == null || Math.abs(item.getTotalPrice() - totalInvestedPrice) > 0.001) {
                    item.setTotalPrice(totalInvestedPrice);
                    needsUpdate = true;
                }
                if (item.getCurrentStock() == null || Math.abs(item.getCurrentStock() - correctStock) > 0.001) {
                    item.setCurrentStock(correctStock);
                    needsUpdate = true;
                }

                if (needsUpdate) {
                    packagingItemRepository.save(item);
                }
            }
        }
        return items.stream().map(item -> PackagingResponse.builder()
                .id(item.getId())
                .name(item.getName())
                .unitSize(item.getUnitSize())
                .unitType(item.getUnitType())
                .totalPrice(item.getTotalPrice())
                .pricePerPiece(item.getPricePerPiece())
                .currentStock(item.getCurrentStock())
                .totalPurchased(item.getTotalPurchased())
                .totalUsed(item.getTotalUsed())
                .isActive(item.getIsActive())
                .imageUrl(item.getImageUrl())
                .createdAt(item.getCreatedAt())
                .build()
        ).collect(Collectors.toList());
    }

    @Override
    public PackagingStatsResponse getPackagingStats() {
        List<PackagingItem> items = packagingItemRepository.findAll();
        long totalContainers = items.size();
        double totalPurchased = items.stream().mapToDouble(i -> i.getTotalPurchased() != null ? i.getTotalPurchased() : 0.0).sum();
        double totalSold = items.stream().mapToDouble(i -> i.getTotalUsed() != null ? i.getTotalUsed() : 0.0).sum();
        double currentStock = items.stream().mapToDouble(i -> i.getCurrentStock() != null ? i.getCurrentStock() : 0.0).sum();
        double totalSpent = items.stream().mapToDouble(i -> i.getTotalPrice() != null ? i.getTotalPrice() : 0.0).sum();

        return PackagingStatsResponse.builder()
                .totalContainers(totalContainers)
                .totalPurchased(totalPurchased)
                .totalSold(totalSold)
                .currentStock(currentStock)
                .totalSpent(totalSpent)
                .build();
    }

    @Override
    public PackagingContainerHistoryResponse getContainerHistory(Long id) {
        PackagingItem item = packagingItemRepository.findById(id)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Packaging container not found"));

        List<PackagingPurchase> purchases = packagingPurchaseRepository.findByPackagingItemIdOrderByTimestampDesc(id);

        List<PackagingPurchaseResponse> purchaseResponses = purchases.stream().map(p -> PackagingPurchaseResponse.builder()
                .id(p.getId())
                .packagingItemId(item.getId())
                .packagingItemName(item.getName())
                .unitSize(p.getUnitSize())
                .unitType(p.getUnitType())
                .totalPrice(p.getTotalPrice())
                .pricePerPiece(p.getPricePerPiece())
                .imageUrl(p.getImageUrl())
                .timestamp(p.getTimestamp())
                .createdAt(p.getCreatedAt())
                .build()
        ).collect(Collectors.toList());

        double totalCount = purchases.stream().mapToDouble(p -> p.getUnitSize() != null ? p.getUnitSize() : 0.0).sum();
        double totalInvested = purchases.stream().mapToDouble(p -> p.getTotalPrice() != null ? p.getTotalPrice() : 0.0).sum();

        // If no purchase records exist yet, fallback to item's own figures
        if (purchases.isEmpty()) {
            totalCount = item.getTotalPurchased() != null ? item.getTotalPurchased() : 0.0;
            totalInvested = item.getTotalPrice() != null ? item.getTotalPrice() : 0.0;
        }

        return PackagingContainerHistoryResponse.builder()
                .containerId(item.getId())
                .containerName(item.getName())
                .unitType(item.getUnitType())
                .totalPurchasedCount(totalCount)
                .totalAmountInvested(totalInvested)
                .currentStock(item.getCurrentStock())
                .purchases(purchaseResponses)
                .build();
    }

    @Override
    public List<PackagingPurchaseResponse> getAllPurchases() {
        List<PackagingPurchase> purchases = packagingPurchaseRepository.findAllByOrderByTimestampDesc();
        return purchases.stream().map(p -> PackagingPurchaseResponse.builder()
                .id(p.getId())
                .packagingItemId(p.getPackagingItem().getId())
                .packagingItemName(p.getPackagingItem().getName())
                .unitSize(p.getUnitSize())
                .unitType(p.getUnitType())
                .totalPrice(p.getTotalPrice())
                .pricePerPiece(p.getPricePerPiece())
                .imageUrl(p.getImageUrl())
                .timestamp(p.getTimestamp())
                .createdAt(p.getCreatedAt())
                .build()
        ).collect(Collectors.toList());
    }

    @Override
    @Transactional
    public ApiResponse reportDamage(PackagingDamageRequest request) {
        PackagingItem item = null;
        if (request.getPackagingItemId() != null) {
            item = packagingItemRepository.findById(request.getPackagingItemId()).orElse(null);
        }
        if (item == null && request.getName() != null && !request.getName().trim().isEmpty()) {
            item = packagingItemRepository.findByName(request.getName().trim()).orElse(null);
        }
        if (item == null) {
            throw new ResponseStatusException(HttpStatus.NOT_FOUND, "Packaging container not found");
        }

        double damageQty = request.getQuantity() != null && request.getQuantity() > 0 ? request.getQuantity() : 0.0;
        if (damageQty <= 0) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Damaged unit count must be greater than 0");
        }

        double currentStock = item.getCurrentStock() != null ? item.getCurrentStock() : 0.0;
        double totalUsed = item.getTotalUsed() != null ? item.getTotalUsed() : 0.0;

        item.setCurrentStock(Math.max(0.0, currentStock - damageQty));
        item.setTotalUsed(totalUsed + damageQty);
        item.setUpdatedAt(LocalDateTime.now());
        packagingItemRepository.save(item);

        return new ApiResponse(200, "Damage reported successfully: " + damageQty + " " + item.getUnitType() + " deducted from stock");
    }

    private LocalDateTime parseTimestamp(String isCustomDate, String timestampStr) {
        boolean customDate = "true".equalsIgnoreCase(isCustomDate) || "1".equals(isCustomDate);
        if (customDate && timestampStr != null && !timestampStr.trim().isEmpty()) {
            try {
                if (timestampStr.contains("T")) {
                    return LocalDateTime.parse(timestampStr.trim());
                } else if (timestampStr.matches("^\\d{4}-\\d{2}-\\d{2}$")) {
                    return LocalDate.parse(timestampStr.trim()).atTime(LocalTime.now());
                }
            } catch (Exception e) {
                // Fallback to now
            }
        }
        return LocalDateTime.now();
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

            // Also copy to root frontend/public/uploads if exists
            File rootUploads = new File("frontend/public/uploads/").getAbsoluteFile();
            if (rootUploads.exists() && !rootUploads.equals(uploadDirFile)) {
                try (InputStream in2 = image.getInputStream()) {
                    File rootDestFile = new File(rootUploads, filename).getAbsoluteFile();
                    Files.copy(in2, rootDestFile.toPath(), StandardCopyOption.REPLACE_EXISTING);
                } catch (Exception ignored) {}
            }

            return "/uploads/" + filename;
        } catch (Exception e) {
            throw new ResponseStatusException(HttpStatus.INTERNAL_SERVER_ERROR, "Failed to save packaging image: " + e.getMessage());
        }
    }
}
