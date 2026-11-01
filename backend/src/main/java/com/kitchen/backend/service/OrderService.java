package com.kitchen.backend.service;

import com.kitchen.backend.dto.ApiResponse;
import com.kitchen.backend.dto.OrderCreateRequest;
import com.kitchen.backend.dto.OrderResponse;

import java.time.LocalDateTime;
import java.util.List;

public interface OrderService {
    OrderResponse createOrder(OrderCreateRequest request);
    List<OrderResponse> bulkCreateOrders(List<OrderCreateRequest> requests);
    List<String> getExistingExternalOrderIds();
    List<OrderResponse> getAllOrders(String fromDate, String toDate);
    OrderResponse getOrderById(Long id);
    OrderResponse updateOrderStatus(Long id, String status);
    OrderResponse updateOrderDateTime(Long id, LocalDateTime newCreatedAt);
    ApiResponse deleteOrder(Long id);
}