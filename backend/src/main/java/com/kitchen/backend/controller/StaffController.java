package com.kitchen.backend.controller;

import com.kitchen.backend.dto.*;
import com.kitchen.backend.service.StaffService;
import jakarta.validation.Valid;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

import java.util.List;

@RestController
@RequestMapping("/api/admin/staff")
public class StaffController {

    @Autowired
    private StaffService staffService;

    @PostMapping("/create")
    public ResponseEntity<StaffResponse> createStaff(@Valid @RequestBody StaffRequest request) {
        return ResponseEntity.ok(staffService.createStaff(request));
    }

    @GetMapping("/all")
    public ResponseEntity<List<StaffResponse>> getAllStaff() {
        return ResponseEntity.ok(staffService.getAllStaff());
    }

    @GetMapping("/{id}")
    public ResponseEntity<StaffResponse> getStaffById(@PathVariable Long id) {
        return ResponseEntity.ok(staffService.getStaffById(id));
    }

    @PutMapping("/{id}")
    public ResponseEntity<StaffResponse> updateStaff(
            @PathVariable Long id,
            @Valid @RequestBody StaffRequest request) {
        return ResponseEntity.ok(staffService.updateStaff(id, request));
    }

    @DeleteMapping("/{id}")
    public ResponseEntity<ApiResponse> deleteStaff(@PathVariable Long id) {
        return ResponseEntity.ok(staffService.deleteStaff(id));
    }

    @PostMapping("/pay-salary")
    public ResponseEntity<StaffSalaryPaymentResponse> paySalary(
            @Valid @RequestBody StaffSalaryPaymentRequest request) {
        return ResponseEntity.ok(staffService.paySalary(request));
    }

    @GetMapping("/salaries/all")
    public ResponseEntity<List<StaffSalaryPaymentResponse>> getAllSalaryPayments() {
        return ResponseEntity.ok(staffService.getAllSalaryPayments());
    }

    @GetMapping("/salaries/staff/{staffId}")
    public ResponseEntity<List<StaffSalaryPaymentResponse>> getSalaryPaymentsByStaffId(
            @PathVariable Long staffId) {
        return ResponseEntity.ok(staffService.getSalaryPaymentsByStaffId(staffId));
    }

    @DeleteMapping("/salaries/{paymentId}")
    public ResponseEntity<ApiResponse> deleteSalaryPayment(@PathVariable Long paymentId) {
        return ResponseEntity.ok(staffService.deleteSalaryPayment(paymentId));
    }
}
