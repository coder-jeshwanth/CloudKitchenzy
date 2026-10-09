package com.kitchen.backend.service;

import com.kitchen.backend.dto.*;

import java.util.List;

public interface StaffService {
    StaffResponse createStaff(StaffRequest request);
    StaffResponse updateStaff(Long id, StaffRequest request);
    ApiResponse deleteStaff(Long id);
    List<StaffResponse> getAllStaff();
    StaffResponse getStaffById(Long id);

    StaffSalaryPaymentResponse paySalary(StaffSalaryPaymentRequest request);
    List<StaffSalaryPaymentResponse> getAllSalaryPayments();
    List<StaffSalaryPaymentResponse> getSalaryPaymentsByStaffId(Long staffId);
    ApiResponse deleteSalaryPayment(Long paymentId);
}
