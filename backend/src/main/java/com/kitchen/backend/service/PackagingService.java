package com.kitchen.backend.service;

import com.kitchen.backend.dto.*;
import org.springframework.core.io.Resource;
import org.springframework.http.ResponseEntity;
import org.springframework.web.multipart.MultipartFile;

import java.util.List;

public interface PackagingService {
    ApiResponse addPackaging(PackagingAddRequest request, MultipartFile image);
    ApiResponse updatePackaging(Long id, PackagingUpdateRequest request, MultipartFile image);
    ApiResponse toggleStatus(Long id);
    ApiResponse deletePackaging(Long id);
    List<PackagingResponse> getAllPackaging();
    PackagingStatsResponse getPackagingStats();
    PackagingContainerHistoryResponse getContainerHistory(Long id);
    List<PackagingPurchaseResponse> getAllPurchases();
    ApiResponse reportDamage(PackagingDamageRequest request);
    ApiResponse uploadAlarmAudio(MultipartFile audioFile);
    PackagingAlarmActiveResponse getActiveAlarms();
    ApiResponse acknowledgeAlarm(PackagingAlarmAcknowledgeRequest request);
    ResponseEntity<Resource> loadAlarmAudioFile(String filename);
}
