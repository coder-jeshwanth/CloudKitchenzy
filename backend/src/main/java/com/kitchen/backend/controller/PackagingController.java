package com.kitchen.backend.controller;

import com.kitchen.backend.dto.*;
import com.kitchen.backend.service.PackagingService;
import jakarta.validation.Valid;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.multipart.MultipartFile;
import org.springframework.web.server.ResponseStatusException;
import tools.jackson.databind.ObjectMapper;

import java.util.List;

@RestController
@RequestMapping("/api/admin/packaging")
public class PackagingController {

    @Autowired
    private PackagingService packagingService;

    @PostMapping(value = "/add", consumes = MediaType.MULTIPART_FORM_DATA_VALUE)
    public ResponseEntity<ApiResponse> addPackagingMultipart(
            @RequestPart("data") String dataJson,
            @RequestPart(value = "image", required = false) MultipartFile image) {
        PackagingAddRequest request;
        try {
            ObjectMapper mapper = new ObjectMapper();
            request = mapper.readValue(dataJson, PackagingAddRequest.class);
        } catch (Exception e) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Invalid request JSON: " + e.getMessage());
        }
        return ResponseEntity.ok(packagingService.addPackaging(request, image));
    }

    @PostMapping(value = "/add", consumes = MediaType.APPLICATION_JSON_VALUE)
    public ResponseEntity<ApiResponse> addPackagingJson(@Valid @RequestBody PackagingAddRequest request) {
        return ResponseEntity.ok(packagingService.addPackaging(request, null));
    }

    @PostMapping("/damage")
    public ResponseEntity<ApiResponse> reportDamage(@RequestBody PackagingDamageRequest request) {
        return ResponseEntity.ok(packagingService.reportDamage(request));
    }

    @GetMapping("/all")
    public ResponseEntity<List<PackagingResponse>> getAllPackaging() {
        return ResponseEntity.ok(packagingService.getAllPackaging());
    }

    @GetMapping("/stats")
    public ResponseEntity<PackagingStatsResponse> getPackagingStats() {
        return ResponseEntity.ok(packagingService.getPackagingStats());
    }

    @GetMapping("/{id}/history")
    public ResponseEntity<PackagingContainerHistoryResponse> getContainerHistory(@PathVariable("id") Long id) {
        return ResponseEntity.ok(packagingService.getContainerHistory(id));
    }

    @GetMapping("/history/all")
    public ResponseEntity<List<PackagingPurchaseResponse>> getAllPurchases() {
        return ResponseEntity.ok(packagingService.getAllPurchases());
    }

    @PutMapping(value = "/{id}", consumes = MediaType.MULTIPART_FORM_DATA_VALUE)
    public ResponseEntity<ApiResponse> updatePackagingMultipart(
            @PathVariable("id") Long id,
            @RequestPart("data") String dataJson,
            @RequestPart(value = "image", required = false) MultipartFile image) {
        PackagingUpdateRequest request;
        try {
            ObjectMapper mapper = new ObjectMapper();
            request = mapper.readValue(dataJson, PackagingUpdateRequest.class);
        } catch (Exception e) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Invalid request JSON: " + e.getMessage());
        }
        return ResponseEntity.ok(packagingService.updatePackaging(id, request, image));
    }

    @PutMapping(value = "/{id}", consumes = MediaType.APPLICATION_JSON_VALUE)
    public ResponseEntity<ApiResponse> updatePackagingJson(
            @PathVariable("id") Long id,
            @Valid @RequestBody PackagingUpdateRequest request) {
        return ResponseEntity.ok(packagingService.updatePackaging(id, request, null));
    }

    @PatchMapping("/{id}/toggle-status")
    public ResponseEntity<ApiResponse> toggleStatus(@PathVariable("id") Long id) {
        return ResponseEntity.ok(packagingService.toggleStatus(id));
    }

    @DeleteMapping("/{id}")
    public ResponseEntity<ApiResponse> deletePackaging(@PathVariable("id") Long id) {
        return ResponseEntity.ok(packagingService.deletePackaging(id));
    }

    @PostMapping(value = "/alarm/upload", consumes = MediaType.MULTIPART_FORM_DATA_VALUE)
    public ResponseEntity<ApiResponse> uploadAlarmAudio(@RequestPart("file") MultipartFile file) {
        return ResponseEntity.ok(packagingService.uploadAlarmAudio(file));
    }

    @GetMapping("/alarm/active")
    public ResponseEntity<PackagingAlarmActiveResponse> getActiveAlarms() {
        return ResponseEntity.ok(packagingService.getActiveAlarms());
    }

    @PostMapping("/alarm/acknowledge")
    public ResponseEntity<ApiResponse> acknowledgeAlarm(@RequestBody(required = false) PackagingAlarmAcknowledgeRequest request) {
        return ResponseEntity.ok(packagingService.acknowledgeAlarm(request));
    }

    @GetMapping("/alarm/audio/{filename}")
    public ResponseEntity<org.springframework.core.io.Resource> getAlarmAudio(@PathVariable("filename") String filename) {
        return packagingService.loadAlarmAudioFile(filename);
    }
}
