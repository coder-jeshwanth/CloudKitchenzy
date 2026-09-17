package com.kitchen.backend.controller;

import com.kitchen.backend.dto.ApiResponse;
import com.kitchen.backend.dto.DeliveryAppAddRequest;
import com.kitchen.backend.dto.DeliveryAppResponse;
import com.kitchen.backend.dto.DeliveryAppUpdateRequest;
import com.kitchen.backend.service.DeliveryAppService;
import jakarta.validation.Valid;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

import java.util.List;

@RestController
@RequestMapping("/api/admin/deliveryApp")
public class DeliveryAppController {

    @Autowired
    private DeliveryAppService deliveryAppService;

    @PostMapping("/add")
    public ResponseEntity<ApiResponse> addDeliveryApp(@Valid @RequestBody DeliveryAppAddRequest request) {
        ApiResponse response = deliveryAppService.addDeliveryApp(request);
        return ResponseEntity.ok(response);
    }

    @GetMapping(value = {"", "/all"})
    public ResponseEntity<List<DeliveryAppResponse>> getAllDeliveryApps() {
        List<DeliveryAppResponse> response = deliveryAppService.getAllDeliveryApps();
        return ResponseEntity.ok(response);
    }

    @PutMapping
    public ResponseEntity<ApiResponse> updateDeliveryApps(@Valid @RequestBody List<DeliveryAppUpdateRequest> requests) {
        ApiResponse response = deliveryAppService.updateDeliveryApps(requests);
        return ResponseEntity.ok(response);
    }

    @PostMapping(value = "/upload-image", consumes = org.springframework.http.MediaType.MULTIPART_FORM_DATA_VALUE)
    public ResponseEntity<java.util.Map<String, String>> uploadPlatformImage(
            @RequestParam(value = "image", required = false) org.springframework.web.multipart.MultipartFile image,
            @RequestParam(value = "file", required = false) org.springframework.web.multipart.MultipartFile file) {
        org.springframework.web.multipart.MultipartFile targetFile = (image != null && !image.isEmpty()) ? image : file;
        if (targetFile == null || targetFile.isEmpty()) {
            throw new org.springframework.web.server.ResponseStatusException(org.springframework.http.HttpStatus.BAD_REQUEST, "Image file is required");
        }
        java.util.Map<String, String> response = deliveryAppService.uploadPlatformImage(targetFile);
        return ResponseEntity.ok(response);
    }
}
