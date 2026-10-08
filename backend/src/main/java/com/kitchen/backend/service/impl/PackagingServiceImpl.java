package com.kitchen.backend.service.impl;

import com.kitchen.backend.dto.*;
import com.kitchen.backend.entity.PackagingItem;
import com.kitchen.backend.entity.PackagingPurchase;
import com.kitchen.backend.repository.PackagingItemRepository;
import com.kitchen.backend.repository.PackagingPurchaseRepository;
import com.kitchen.backend.service.PackagingService;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.core.io.ByteArrayResource;
import org.springframework.core.io.FileSystemResource;
import org.springframework.core.io.Resource;
import org.springframework.http.HttpHeaders;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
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

    @Autowired
    private com.kitchen.backend.service.KitchenContextService kitchenContextService;

    @Autowired
    private com.kitchen.backend.repository.PackagingAlarmSettingRepository packagingAlarmSettingRepository;

    @Override
    @Transactional
    public ApiResponse addPackaging(PackagingAddRequest request, MultipartFile image) {
        Long kitchenId = kitchenContextService.getCurrentKitchenId();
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
        Optional<PackagingItem> existing = packagingItemRepository.findByNameAndKitchenId(name, kitchenId);
        if (existing.isPresent()) {
            savedItem = existing.get();
        } else {
            PackagingItem item = PackagingItem.builder()
                    .kitchenId(kitchenId)
                    .name(name)
                    .unitSize(unitSize)
                    .unitType(unitType)
                    .totalPrice(0.0)
                    .pricePerPiece(pricePerPiece)
                    .currentStock(0.0)
                    .totalPurchased(0.0)
                    .totalUsed(0.0)
                    .isActive(true)
                    .isCover(request.getIsCover() != null ? request.getIsCover() : false)
                    .imageUrl(imageUrl)
                    .build();

            savedItem = packagingItemRepository.save(item);
        }

        // Record Purchase History Transaction
        PackagingPurchase purchase = PackagingPurchase.builder()
                .kitchenId(kitchenId)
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
        if (request.getIsCover() != null) {
            savedItem.setIsCover(request.getIsCover());
        }
        if (request.getStockReminder() != null) {
            savedItem.setStockReminder(request.getStockReminder());
        }
        if (savedItem.getCurrentStock() != null && savedItem.getStockReminder() != null
                && savedItem.getCurrentStock() > savedItem.getStockReminder()) {
            savedItem.setAlarmDismissed(false);
        }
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
        if (request.getStockReminder() != null) {
            item.setStockReminder(request.getStockReminder());
            if (item.getCurrentStock() != null && item.getCurrentStock() > request.getStockReminder()) {
                item.setAlarmDismissed(false);
            }
        }
        if (request.getAlarmDismissed() != null) {
            item.setAlarmDismissed(request.getAlarmDismissed());
        }
        if (request.getIsCover() != null) {
            item.setIsCover(request.getIsCover());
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
        Long kitchenId = kitchenContextService.getCurrentKitchenId();
        List<PackagingItem> items = packagingItemRepository.findByKitchenIdOrderByCreatedAtDesc(kitchenId);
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
        return items.stream().map(item -> {
            List<PackagingPurchase> purchases = packagingPurchaseRepository.findByPackagingItemIdOrderByTimestampDesc(item.getId());
            Double prevPricePerPiece = null;
            Double priceDiff = null;
            Double pricePercentChange = null;
            String priceTrend = "none";

            if (purchases != null && purchases.size() > 1) {
                PackagingPurchase latest = purchases.get(0);
                PackagingPurchase prev = purchases.get(1);
                Double latestRate = latest.getPricePerPiece() != null ? latest.getPricePerPiece() : (latest.getUnitSize() != null && latest.getUnitSize() > 0 ? latest.getTotalPrice() / latest.getUnitSize() : null);
                Double prevRate = prev.getPricePerPiece() != null ? prev.getPricePerPiece() : (prev.getUnitSize() != null && prev.getUnitSize() > 0 ? prev.getTotalPrice() / prev.getUnitSize() : null);

                if (latestRate != null && prevRate != null && prevRate > 0 && latestRate > 0) {
                    prevPricePerPiece = prevRate;
                    priceDiff = latestRate - prevRate;
                    pricePercentChange = ((latestRate - prevRate) / prevRate) * 100.0;
                    if (priceDiff > 0.005) {
                        priceTrend = "increased";
                    } else if (priceDiff < -0.005) {
                        priceTrend = "decreased";
                    } else {
                        priceTrend = "unchanged";
                    }
                }
            }

            return PackagingResponse.builder()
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
                    .prevPricePerPiece(prevPricePerPiece)
                    .priceDiff(priceDiff)
                    .pricePercentChange(pricePercentChange)
                    .priceTrend(priceTrend)
                    .stockReminder(item.getStockReminder())
                    .alarmDismissed(item.getAlarmDismissed())
                    .isCover(item.getIsCover() != null ? item.getIsCover() : false)
                    .build();
        }).collect(Collectors.toList());
    }

    @Override
    public PackagingStatsResponse getPackagingStats() {
        Long kitchenId = kitchenContextService.getCurrentKitchenId();
        List<PackagingItem> items = packagingItemRepository.findByKitchenIdOrderByCreatedAtDesc(kitchenId);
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
        Long kitchenId = kitchenContextService.getCurrentKitchenId();
        List<PackagingPurchase> purchases = packagingPurchaseRepository.findByKitchenIdOrderByTimestampDesc(kitchenId);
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

    @Override
    @Transactional
    public ApiResponse uploadAlarmAudio(MultipartFile audioFile) {
        if (audioFile == null || audioFile.isEmpty()) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Audio file is required");
        }
        Long kitchenId = kitchenContextService.getCurrentKitchenId();
        try {
            String originalFilename = audioFile.getOriginalFilename();
            String fileExtension = "";
            if (originalFilename != null && originalFilename.contains(".")) {
                fileExtension = originalFilename.substring(originalFilename.lastIndexOf("."));
            }
            String filename = "alarm-" + UUID.randomUUID().toString() + fileExtension;

            byte[] bytes = audioFile.getBytes();

            // Save to all potential static resource locations for Spring Boot and Vite
            File[] targetDirs = new File[] {
                new File("../frontend/public/uploads/audio/").getAbsoluteFile(),
                new File("frontend/public/uploads/audio/").getAbsoluteFile(),
                new File("uploads/audio/").getAbsoluteFile(),
                new File("backend/uploads/audio/").getAbsoluteFile(),
                new File("../frontend/dist/uploads/audio/").getAbsoluteFile(),
                new File("frontend/dist/uploads/audio/").getAbsoluteFile()
            };

            for (File dir : targetDirs) {
                try {
                    if (!dir.exists()) {
                        dir.mkdirs();
                    }
                    File dest = new File(dir, filename);
                    Files.write(dest.toPath(), bytes);
                } catch (Exception ignored) {}
            }

            String audioUrl = "/api/admin/packaging/alarm/audio/" + filename;

            // Save / Update in DB
            com.kitchen.backend.entity.PackagingAlarmSetting setting = packagingAlarmSettingRepository.findByKitchenId(kitchenId)
                    .orElse(com.kitchen.backend.entity.PackagingAlarmSetting.builder().kitchenId(kitchenId).build());

            setting.setAudioUrl(audioUrl);
            setting.setAudioOriginalName(originalFilename != null ? originalFilename : filename);
            setting.setIsEnabled(true);
            setting.setUpdatedAt(LocalDateTime.now());
            packagingAlarmSettingRepository.save(setting);

            return new ApiResponse(200, audioUrl);
        } catch (Exception e) {
            throw new ResponseStatusException(HttpStatus.INTERNAL_SERVER_ERROR, "Failed to save alarm music: " + e.getMessage());
        }
    }

    @Override
    public PackagingAlarmActiveResponse getActiveAlarms() {
        Long kitchenId = kitchenContextService.getCurrentKitchenId();
        com.kitchen.backend.entity.PackagingAlarmSetting setting = packagingAlarmSettingRepository.findByKitchenId(kitchenId).orElse(null);

        String audioUrl = setting != null ? setting.getAudioUrl() : null;
        if (audioUrl != null && audioUrl.startsWith("/uploads/audio/")) {
            audioUrl = audioUrl.replace("/uploads/audio/", "/api/admin/packaging/alarm/audio/");
        }
        if (audioUrl == null || audioUrl.trim().isEmpty()) {
            audioUrl = "/api/admin/packaging/alarm/audio/default-alarm.wav";
        }
        String origName = (setting != null && setting.getAudioOriginalName() != null && !setting.getAudioOriginalName().trim().isEmpty())
                ? setting.getAudioOriginalName()
                : "Default Siren Tone";

        // If setting is disabled, no alarm
        if (setting != null && Boolean.FALSE.equals(setting.getIsEnabled())) {
            return PackagingAlarmActiveResponse.builder()
                    .hasAlarm(false)
                    .audioUrl(audioUrl)
                    .audioOriginalName(origName)
                    .alertItems(List.of())
                    .build();
        }

        List<PackagingItem> items = packagingItemRepository.findByKitchenIdOrderByCreatedAtDesc(kitchenId);

        List<PackagingAlarmItemDto> alertItems = items.stream()
                .filter(it -> Boolean.TRUE.equals(it.getIsActive()))
                .filter(it -> it.getStockReminder() != null && it.getStockReminder() > 0)
                .filter(it -> it.getCurrentStock() != null && it.getCurrentStock() <= it.getStockReminder())
                .filter(it -> it.getAlarmDismissed() == null || !it.getAlarmDismissed())
                .map(it -> PackagingAlarmItemDto.builder()
                        .id(it.getId())
                        .name(it.getName())
                        .currentStock(it.getCurrentStock())
                        .stockReminder(it.getStockReminder())
                        .unitType(it.getUnitType())
                        .imageUrl(it.getImageUrl())
                        .build())
                .collect(Collectors.toList());

        boolean hasAlarm = !alertItems.isEmpty();

        return PackagingAlarmActiveResponse.builder()
                .hasAlarm(hasAlarm)
                .audioUrl(audioUrl)
                .audioOriginalName(origName)
                .alertItems(alertItems)
                .build();
    }

    @Override
    @Transactional
    public ApiResponse acknowledgeAlarm(PackagingAlarmAcknowledgeRequest request) {
        Long kitchenId = kitchenContextService.getCurrentKitchenId();
        List<PackagingItem> items = packagingItemRepository.findByKitchenIdOrderByCreatedAtDesc(kitchenId);

        List<Long> targetIds = (request != null && request.getItemIds() != null && !request.getItemIds().isEmpty())
                ? request.getItemIds()
                : items.stream()
                        .filter(it -> it.getStockReminder() != null && it.getCurrentStock() != null && it.getCurrentStock() <= it.getStockReminder())
                        .map(PackagingItem::getId)
                        .collect(Collectors.toList());

        for (PackagingItem it : items) {
            if (targetIds.contains(it.getId())) {
                it.setAlarmDismissed(true);
                it.setUpdatedAt(LocalDateTime.now());
                packagingItemRepository.save(it);
            }
        }

        return new ApiResponse(200, "Packaging stock alarm acknowledged successfully");
    }

    @Override
    public ResponseEntity<Resource> loadAlarmAudioFile(String filename) {
        if (filename == null || filename.trim().isEmpty() || filename.contains("..")) {
            filename = "default-alarm.wav";
        }

        File[] candidateDirs = new File[] {
            new File("uploads/audio/").getAbsoluteFile(),
            new File("backend/uploads/audio/").getAbsoluteFile(),
            new File("../frontend/public/uploads/audio/").getAbsoluteFile(),
            new File("frontend/public/uploads/audio/").getAbsoluteFile(),
            new File("../frontend/dist/uploads/audio/").getAbsoluteFile(),
            new File("frontend/dist/uploads/audio/").getAbsoluteFile(),
            new File("uploads/").getAbsoluteFile(),
            new File("backend/uploads/").getAbsoluteFile(),
            new File("../frontend/public/uploads/").getAbsoluteFile(),
            new File("frontend/public/uploads/").getAbsoluteFile(),
            new File("../frontend/public/").getAbsoluteFile(),
            new File("frontend/public/").getAbsoluteFile()
        };

        File found = null;
        for (File dir : candidateDirs) {
            File target = new File(dir, filename);
            if (target.exists() && target.isFile() && target.length() > 0) {
                found = target;
                break;
            }
        }

        if (found != null) {
            try {
                Resource resource = new FileSystemResource(found);
                String contentType = Files.probeContentType(found.toPath());
                if (contentType == null) {
                    if (filename.endsWith(".mp3")) contentType = "audio/mpeg";
                    else if (filename.endsWith(".wav")) contentType = "audio/wav";
                    else if (filename.endsWith(".ogg")) contentType = "audio/ogg";
                    else if (filename.endsWith(".m4a")) contentType = "audio/mp4";
                    else contentType = "audio/mpeg";
                }
                return ResponseEntity.ok()
                        .header(HttpHeaders.CONTENT_TYPE, contentType)
                        .header(HttpHeaders.ACCEPT_RANGES, "bytes")
                        .header(HttpHeaders.CONTENT_LENGTH, String.valueOf(found.length()))
                        .header(HttpHeaders.CACHE_CONTROL, "public, max-age=86400")
                        .body(resource);
            } catch (Exception ignored) {}
        }

        // Guaranteed fallback: synthesize valid WAV alarm sound so the browser audio element NEVER fails
        byte[] defaultWav = generateDefaultAlarmWav();
        Resource defaultResource = new ByteArrayResource(defaultWav);
        return ResponseEntity.ok()
                .header(HttpHeaders.CONTENT_TYPE, "audio/wav")
                .header(HttpHeaders.ACCEPT_RANGES, "bytes")
                .header(HttpHeaders.CONTENT_LENGTH, String.valueOf(defaultWav.length))
                .header(HttpHeaders.CACHE_CONTROL, "no-cache")
                .body(defaultResource);
    }

    private byte[] generateDefaultAlarmWav() {
        try {
            int sampleRate = 44100;
            int numSamples = sampleRate; // 1 second
            byte[] pcmData = new byte[numSamples * 2];

            for (int i = 0; i < numSamples; i++) {
                double time = (double) i / sampleRate;
                double freq = (time < 0.25 || (time >= 0.5 && time < 0.75)) ? 880.0 : 660.0;
                double angle = 2.0 * Math.PI * freq * time;
                short sample = (short) (Math.sin(angle) * 16000.0);
                pcmData[i * 2] = (byte) (sample & 0xFF);
                pcmData[i * 2 + 1] = (byte) ((sample >> 8) & 0xFF);
            }

            java.io.ByteArrayOutputStream out = new java.io.ByteArrayOutputStream();
            out.write("RIFF".getBytes());
            int totalDataLen = pcmData.length + 36;
            out.write(new byte[]{
                (byte) (totalDataLen & 0xff),
                (byte) ((totalDataLen >> 8) & 0xff),
                (byte) ((totalDataLen >> 16) & 0xff),
                (byte) ((totalDataLen >> 24) & 0xff)
            });
            out.write("WAVEfmt ".getBytes());
            out.write(new byte[]{16, 0, 0, 0});
            out.write(new byte[]{1, 0});
            out.write(new byte[]{1, 0});
            out.write(new byte[]{
                (byte) (sampleRate & 0xff),
                (byte) ((sampleRate >> 8) & 0xff),
                (byte) ((sampleRate >> 16) & 0xff),
                (byte) ((sampleRate >> 24) & 0xff)
            });
            int byteRate = sampleRate * 2;
            out.write(new byte[]{
                (byte) (byteRate & 0xff),
                (byte) ((byteRate >> 8) & 0xff),
                (byte) ((byteRate >> 16) & 0xff),
                (byte) ((byteRate >> 24) & 0xff)
            });
            out.write(new byte[]{2, 0});
            out.write(new byte[]{16, 0});
            out.write("data".getBytes());
            int dataLen = pcmData.length;
            out.write(new byte[]{
                (byte) (dataLen & 0xff),
                (byte) ((dataLen >> 8) & 0xff),
                (byte) ((dataLen >> 16) & 0xff),
                (byte) ((dataLen >> 24) & 0xff)
            });
            out.write(pcmData);
            return out.toByteArray();
        } catch (Exception e) {
            return new byte[0];
        }
    }
}
