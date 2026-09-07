package com.kitchen.backend.service;

import com.kitchen.backend.dto.ApiResponse;
import com.kitchen.backend.dto.PayoutCreateRequest;
import com.kitchen.backend.dto.PayoutResponse;

import java.util.List;

public interface PayoutService {

    PayoutResponse createPayout(PayoutCreateRequest request);

    List<PayoutResponse> getAllPayouts(String platform, String fromDate, String toDate);

    PayoutResponse getPayoutById(Long id);

    PayoutResponse updatePayout(Long id, PayoutCreateRequest request);

    ApiResponse deletePayout(Long id);
}
