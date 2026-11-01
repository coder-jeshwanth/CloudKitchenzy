package com.kitchen.backend.controller;

import com.kitchen.backend.dto.ApiResponse;
import com.kitchen.backend.dto.OrderCreateRequest;
import com.kitchen.backend.dto.OrderDateTimeUpdateRequest;
import com.kitchen.backend.dto.OrderResponse;
import com.kitchen.backend.dto.OrderStatusUpdateRequest;
import com.kitchen.backend.service.OrderService;
import jakarta.validation.Valid;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

import java.util.List;

@RestController
@RequestMapping("/api/admin/orders")
public class OrderController {

    @Autowired
    private OrderService orderService;

    @PostMapping("/create")
    public ResponseEntity<OrderResponse> createOrder(@Valid @RequestBody OrderCreateRequest request) {
        return ResponseEntity.ok(orderService.createOrder(request));
    }

    @PostMapping("/bulk-create")
    public ResponseEntity<List<OrderResponse>> bulkCreateOrders(@Valid @RequestBody List<OrderCreateRequest> requests) {
        return ResponseEntity.ok(orderService.bulkCreateOrders(requests));
    }

    @GetMapping("/existing-external-ids")
    public ResponseEntity<List<String>> getExistingExternalOrderIds() {
        return ResponseEntity.ok(orderService.getExistingExternalOrderIds());
    }

    @GetMapping("/all")
    public ResponseEntity<List<OrderResponse>> getAllOrders(
            @RequestParam(required = false) String fromDate,
            @RequestParam(required = false) String toDate) {
        return ResponseEntity.ok(orderService.getAllOrders(fromDate, toDate));
    }

    @GetMapping("/{id}")
    public ResponseEntity<OrderResponse> getOrderById(@PathVariable Long id) {
        return ResponseEntity.ok(orderService.getOrderById(id));
    }

    @PatchMapping("/{id}/status")
    public ResponseEntity<OrderResponse> updateOrderStatus(
            @PathVariable Long id,
            @Valid @RequestBody OrderStatusUpdateRequest request) {
        return ResponseEntity.ok(orderService.updateOrderStatus(id, request.getStatus()));
    }

    @PatchMapping("/{id}/datetime")
    public ResponseEntity<OrderResponse> updateOrderDateTime(
            @PathVariable Long id,
            @Valid @RequestBody OrderDateTimeUpdateRequest request) {
        return ResponseEntity.ok(orderService.updateOrderDateTime(id, request.getCreatedAt()));
    }

    @DeleteMapping("/{id}")
    public ResponseEntity<ApiResponse> deleteOrder(@PathVariable Long id) {
        return ResponseEntity.ok(orderService.deleteOrder(id));
    }
}