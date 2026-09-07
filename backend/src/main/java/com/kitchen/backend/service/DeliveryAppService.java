package com.kitchen.backend.service;

import com.kitchen.backend.dto.ApiResponse;
import com.kitchen.backend.dto.DeliveryAppAddRequest;
import com.kitchen.backend.dto.DeliveryAppResponse;
import com.kitchen.backend.dto.DeliveryAppUpdateRequest;

import org.springframework.web.multipart.MultipartFile;
import java.util.List;
import java.util.Map;

public interface DeliveryAppService {
    ApiResponse addDeliveryApp(DeliveryAppAddRequest request);
    List<DeliveryAppResponse> getAllDeliveryApps();
    ApiResponse updateDeliveryApps(List<DeliveryAppUpdateRequest> requests);
    Map<String, String> uploadPlatformImage(MultipartFile image);
}
