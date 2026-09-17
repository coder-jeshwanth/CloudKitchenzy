package com.kitchen.backend.service.impl;

import com.kitchen.backend.dto.ApiResponse;
import com.kitchen.backend.dto.DeliveryAppAddRequest;
import com.kitchen.backend.dto.DeliveryAppResponse;
import com.kitchen.backend.dto.DeliveryAppUpdateRequest;
import com.kitchen.backend.entity.DeliveryApp;
import com.kitchen.backend.repository.DeliveryAppRepository;
import com.kitchen.backend.service.DeliveryAppService;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;

import org.springframework.web.multipart.MultipartFile;

import java.io.File;
import java.io.InputStream;
import java.nio.file.Files;
import java.nio.file.StandardCopyOption;
import java.util.*;
import java.util.stream.Collectors;

@Service
public class DeliveryAppServiceImpl implements DeliveryAppService {

    @Autowired
    private DeliveryAppRepository deliveryAppRepository;

    @Autowired
    private com.kitchen.backend.service.KitchenContextService kitchenContextService;

    @Override
    public ApiResponse addDeliveryApp(DeliveryAppAddRequest request) {
        Long kitchenId = kitchenContextService.getCurrentKitchenId();
        String name = request.getName().trim();

        Optional<DeliveryApp> existingApp = deliveryAppRepository.findByNameAndKitchenId(name, kitchenId);
        if (existingApp.isPresent()) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Delivery app with this name already exists in this kitchen");
        }

        DeliveryApp app = DeliveryApp.builder()
                .kitchenId(kitchenId)
                .name(name)
                .overallCommission(request.getOverallPercentage())
                .profitPercentage(request.getProfitPercentage() != null ? request.getProfitPercentage() : 0.0)
                .imageUrl(request.getImageUrl())
                .build();

        deliveryAppRepository.save(app);

        return ApiResponse.builder()
                .statusCode(200)
                .message("Delivery partner added successfully")
                .build();
    }

    @Override
    public List<DeliveryAppResponse> getAllDeliveryApps() {
        Long kitchenId = kitchenContextService.getCurrentKitchenId();
        List<DeliveryApp> apps = deliveryAppRepository.findByKitchenId(kitchenId);
        if (apps.isEmpty() && kitchenId != null) {
            apps = seedDefaultPlatformsForKitchen(kitchenId);
        }
        return apps.stream().map(app ->
                DeliveryAppResponse.builder()
                        .id(app.getId())
                        .name(app.getName())
                        .overallPercentage(app.getOverallCommission())
                        .profitPercentage(app.getProfitPercentage() != null ? app.getProfitPercentage() : 0.0)
                        .imageUrl(app.getImageUrl())
                        .build()
        ).collect(Collectors.toList());
    }

    private List<DeliveryApp> seedDefaultPlatformsForKitchen(Long kitchenId) {
        if (kitchenId == null) return Collections.emptyList();

        List<DeliveryApp> defaults = new ArrayList<>();
        defaults.add(DeliveryApp.builder()
                .kitchenId(kitchenId)
                .name("Swiggy")
                .overallCommission(50.0)
                .profitPercentage(100.0)
                .imageUrl("/uploads/platform_2dbe8963-6d20-4ee0-8827-e99a830a1906.png")
                .build());
        defaults.add(DeliveryApp.builder()
                .kitchenId(kitchenId)
                .name("Zomato")
                .overallCommission(50.0)
                .profitPercentage(100.0)
                .imageUrl("/uploads/platform_93f09e9f-508c-41f4-9735-ba0a401b211c.png")
                .build());
        defaults.add(DeliveryApp.builder()
                .kitchenId(kitchenId)
                .name("Ownly")
                .overallCommission(0.0)
                .profitPercentage(100.0)
                .imageUrl("/uploads/platform_4fe60184-63e5-44b0-96c6-641a9ef3ed5f.jfif")
                .build());
        defaults.add(DeliveryApp.builder()
                .kitchenId(kitchenId)
                .name("Offline")
                .overallCommission(0.0)
                .profitPercentage(100.0)
                .imageUrl("/uploads/platform_8716d767-0373-4e8e-aa5a-94536e7e8406.png")
                .build());

        return deliveryAppRepository.saveAll(defaults);
    }

    @Override
    @Transactional
    public ApiResponse updateDeliveryApps(List<DeliveryAppUpdateRequest> requests) {
        Long kitchenId = kitchenContextService.getCurrentKitchenId();
        Set<Long> requestIds = new java.util.HashSet<>();
        List<DeliveryApp> existingApps = deliveryAppRepository.findByKitchenId(kitchenId);
        Set<String> processedNames = new java.util.HashSet<>();

        for (DeliveryAppUpdateRequest req : requests) {
            String name = req.getName().trim();
            if (processedNames.contains(name.toLowerCase())) {
                throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Duplicate platform name in request: " + req.getName());
            }
            processedNames.add(name.toLowerCase());

            double profitPct = req.getProfitPercentage() != null ? req.getProfitPercentage() : 0.0;

            if (req.getId() != null) {
                // Ensure this ID belongs to the current kitchen!
                DeliveryApp existing = deliveryAppRepository.findByIdAndKitchenId(req.getId(), kitchenId).orElse(null);

                if (existing != null) {
                    Optional<DeliveryApp> namedApp = deliveryAppRepository.findByNameAndKitchenId(name, kitchenId);
                    if (namedApp.isPresent() && !namedApp.get().getId().equals(existing.getId())) {
                        throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Delivery app with name '" + req.getName() + "' already exists in this kitchen");
                    }

                    existing.setName(name);
                    existing.setKitchenId(kitchenId);
                    existing.setOverallCommission(req.getOverallPercentage());
                    existing.setProfitPercentage(profitPct);
                    existing.setImageUrl(req.getImageUrl());
                    deliveryAppRepository.save(existing);
                    requestIds.add(existing.getId());
                } else {
                    Optional<DeliveryApp> namedApp = deliveryAppRepository.findByNameAndKitchenId(name, kitchenId);
                    if (namedApp.isPresent()) {
                        throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Delivery app with name '" + req.getName() + "' already exists in this kitchen");
                    }
                    DeliveryApp newApp = DeliveryApp.builder()
                            .kitchenId(kitchenId)
                            .name(name)
                            .overallCommission(req.getOverallPercentage())
                            .profitPercentage(profitPct)
                            .imageUrl(req.getImageUrl())
                            .build();
                    DeliveryApp saved = deliveryAppRepository.save(newApp);
                    requestIds.add(saved.getId());
                }
            } else {
                Optional<DeliveryApp> namedApp = deliveryAppRepository.findByNameAndKitchenId(name, kitchenId);
                if (namedApp.isPresent()) {
                    throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Delivery app with name '" + req.getName() + "' already exists in this kitchen");
                }
                DeliveryApp newApp = DeliveryApp.builder()
                        .kitchenId(kitchenId)
                        .name(name)
                        .overallCommission(req.getOverallPercentage())
                        .profitPercentage(profitPct)
                        .imageUrl(req.getImageUrl())
                        .build();
                DeliveryApp saved = deliveryAppRepository.save(newApp);
                requestIds.add(saved.getId());
            }
        }

        for (DeliveryApp existing : existingApps) {
            if (!requestIds.contains(existing.getId())) {
                deliveryAppRepository.delete(existing);
            }
        }

        return ApiResponse.builder()
                .statusCode(200)
                .message("updated succesfully")
                .build();
    }

    @Override
    public Map<String, String> uploadPlatformImage(MultipartFile image) {
        if (image == null || image.isEmpty()) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "File cannot be empty");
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
            String filename = "platform_" + UUID.randomUUID().toString() + fileExtension;
            File destinationFile = new File(uploadDirFile, filename).getAbsoluteFile();

            try (InputStream in = image.getInputStream()) {
                Files.copy(in, destinationFile.toPath(), StandardCopyOption.REPLACE_EXISTING);
            }

            // Also copy to root frontend/public/uploads if it's a separate path
            File rootUploads = new File("frontend/public/uploads/").getAbsoluteFile();
            if (rootUploads.exists() && !rootUploads.equals(uploadDirFile)) {
                try (InputStream in2 = image.getInputStream()) {
                    File rootDestFile = new File(rootUploads, filename).getAbsoluteFile();
                    Files.copy(in2, rootDestFile.toPath(), StandardCopyOption.REPLACE_EXISTING);
                } catch (Exception ignored) {}
            }

            // Also copy to dist/uploads if dist exists
            File distUploads = new File("../frontend/dist/uploads/").getAbsoluteFile();
            if (distUploads.exists()) {
                try (InputStream in3 = image.getInputStream()) {
                    File distDestFile = new File(distUploads, filename).getAbsoluteFile();
                    Files.copy(in3, distDestFile.toPath(), StandardCopyOption.REPLACE_EXISTING);
                } catch (Exception ignored) {}
            }

            Map<String, String> response = new HashMap<>();
            response.put("imageUrl", "/uploads/" + filename);
            response.put("message", "File uploaded successfully");
            return response;
        } catch (Exception e) {
            throw new ResponseStatusException(HttpStatus.INTERNAL_SERVER_ERROR, "Failed to save file: " + e.getMessage());
        }
    }
}
