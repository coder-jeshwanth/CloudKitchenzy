package com.kitchen.backend.controller;

import com.kitchen.backend.dto.ApiResponse;
import com.kitchen.backend.dto.PayoutCreateRequest;
import com.kitchen.backend.dto.PayoutResponse;
import com.kitchen.backend.service.PayoutService;
import jakarta.validation.Valid;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

import java.util.List;

@RestController
@RequestMapping("/api/admin/payouts")
public class PayoutController {

    @Autowired
    private PayoutService payoutService;

    @PostMapping("/create")
    public ResponseEntity<PayoutResponse> createPayout(@Valid @RequestBody PayoutCreateRequest request) {
        return ResponseEntity.ok(payoutService.createPayout(request));
    }

    @GetMapping("/all")
    public ResponseEntity<List<PayoutResponse>> getAllPayouts(
            @RequestParam(required = false) String platform,
            @RequestParam(required = false) String fromDate,
            @RequestParam(required = false) String toDate) {
        return ResponseEntity.ok(payoutService.getAllPayouts(platform, fromDate, toDate));
    }

    @GetMapping("/{id}")
    public ResponseEntity<PayoutResponse> getPayoutById(@PathVariable Long id) {
        return ResponseEntity.ok(payoutService.getPayoutById(id));
    }

    @PutMapping("/{id}")
    public ResponseEntity<PayoutResponse> updatePayout(
            @PathVariable Long id,
            @Valid @RequestBody PayoutCreateRequest request) {
        return ResponseEntity.ok(payoutService.updatePayout(id, request));
    }

    @DeleteMapping("/{id}")
    public ResponseEntity<ApiResponse> deletePayout(@PathVariable Long id) {
        return ResponseEntity.ok(payoutService.deletePayout(id));
    }
}
