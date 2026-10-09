package com.kitchen.backend.service.impl;

import com.kitchen.backend.dto.*;
import com.kitchen.backend.entity.Staff;
import com.kitchen.backend.entity.StaffSalaryPayment;
import com.kitchen.backend.repository.StaffRepository;
import com.kitchen.backend.repository.StaffSalaryPaymentRepository;
import com.kitchen.backend.service.KitchenContextService;
import com.kitchen.backend.service.StaffService;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;

import java.time.LocalDate;
import java.time.LocalDateTime;
import java.time.format.DateTimeFormatter;
import java.util.List;
import java.util.stream.Collectors;

@Service
public class StaffServiceImpl implements StaffService {

    @Autowired
    private StaffRepository staffRepository;

    @Autowired
    private StaffSalaryPaymentRepository salaryPaymentRepository;

    @Autowired
    private KitchenContextService kitchenContextService;

    @Override
    @Transactional
    public StaffResponse createStaff(StaffRequest request) {
        Long kitchenId = kitchenContextService.getCurrentKitchenId();

        Staff staff = Staff.builder()
                .kitchenId(kitchenId)
                .name(request.getName().trim())
                .phoneNumber(request.getPhoneNumber().trim())
                .dateOfBirth(request.getDateOfBirth() != null ? request.getDateOfBirth().trim() : null)
                .gender(request.getGender().trim())
                .workingTime(request.getWorkingTime().trim())
                .salary(request.getSalary())
                .build();

        Staff saved = staffRepository.save(staff);
        return mapToStaffResponse(saved);
    }

    @Override
    @Transactional
    public StaffResponse updateStaff(Long id, StaffRequest request) {
        Long kitchenId = kitchenContextService.getCurrentKitchenId();
        Staff staff = staffRepository.findByIdAndKitchenId(id, kitchenId)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Staff not found with id: " + id));

        staff.setName(request.getName().trim());
        staff.setPhoneNumber(request.getPhoneNumber().trim());
        staff.setDateOfBirth(request.getDateOfBirth() != null ? request.getDateOfBirth().trim() : null);
        staff.setGender(request.getGender().trim());
        staff.setWorkingTime(request.getWorkingTime().trim());
        staff.setSalary(request.getSalary());

        Staff updated = staffRepository.save(staff);
        return mapToStaffResponse(updated);
    }

    @Override
    @Transactional
    public ApiResponse deleteStaff(Long id) {
        Long kitchenId = kitchenContextService.getCurrentKitchenId();
        Staff staff = staffRepository.findByIdAndKitchenId(id, kitchenId)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Staff not found with id: " + id));

        staffRepository.delete(staff);
        return new ApiResponse(200, "Staff deleted successfully");
    }

    @Override
    public List<StaffResponse> getAllStaff() {
        Long kitchenId = kitchenContextService.getCurrentKitchenId();
        List<Staff> staffList = staffRepository.findByKitchenIdOrderByIdDesc(kitchenId);

        return staffList.stream()
                .map(this::mapToStaffResponse)
                .collect(Collectors.toList());
    }

    @Override
    public StaffResponse getStaffById(Long id) {
        Long kitchenId = kitchenContextService.getCurrentKitchenId();
        Staff staff = staffRepository.findByIdAndKitchenId(id, kitchenId)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Staff not found with id: " + id));

        return mapToStaffResponse(staff);
    }

    @Override
    @Transactional
    public StaffSalaryPaymentResponse paySalary(StaffSalaryPaymentRequest request) {
        Long kitchenId = kitchenContextService.getCurrentKitchenId();
        Staff staff = staffRepository.findByIdAndKitchenId(request.getStaffId(), kitchenId)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Staff not found with id: " + request.getStaffId()));

        LocalDateTime paymentDateTime = parseDateTime(request.getPaymentDate());
        if (paymentDateTime == null) {
            paymentDateTime = LocalDateTime.now();
        }

        String paymentMonth = request.getPaymentMonth();
        if (paymentMonth == null || paymentMonth.trim().isEmpty()) {
            DateTimeFormatter monthFormatter = DateTimeFormatter.ofPattern("MMMM yyyy");
            paymentMonth = paymentDateTime.format(monthFormatter);
        }

        StaffSalaryPayment payment = StaffSalaryPayment.builder()
                .kitchenId(kitchenId)
                .staffId(staff.getId())
                .staffName(staff.getName())
                .amount(request.getAmount())
                .paymentDate(paymentDateTime)
                .paymentMonth(paymentMonth.trim())
                .paymentMode(request.getPaymentMode() != null ? request.getPaymentMode().trim() : "Cash")
                .notes(request.getNotes() != null ? request.getNotes().trim() : null)
                .build();

        StaffSalaryPayment saved = salaryPaymentRepository.save(payment);
        return mapToSalaryPaymentResponse(saved);
    }

    @Override
    public List<StaffSalaryPaymentResponse> getAllSalaryPayments() {
        Long kitchenId = kitchenContextService.getCurrentKitchenId();
        List<StaffSalaryPayment> payments = salaryPaymentRepository.findByKitchenIdOrderByPaymentDateDesc(kitchenId);

        return payments.stream()
                .map(this::mapToSalaryPaymentResponse)
                .collect(Collectors.toList());
    }

    @Override
    public List<StaffSalaryPaymentResponse> getSalaryPaymentsByStaffId(Long staffId) {
        Long kitchenId = kitchenContextService.getCurrentKitchenId();
        List<StaffSalaryPayment> payments = salaryPaymentRepository.findByKitchenIdAndStaffIdOrderByPaymentDateDesc(kitchenId, staffId);

        return payments.stream()
                .map(this::mapToSalaryPaymentResponse)
                .collect(Collectors.toList());
    }

    @Override
    @Transactional
    public ApiResponse deleteSalaryPayment(Long paymentId) {
        StaffSalaryPayment payment = salaryPaymentRepository.findById(paymentId)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Salary payment record not found with id: " + paymentId));

        salaryPaymentRepository.delete(payment);
        return new ApiResponse(200, "Salary payment record deleted successfully");
    }

    private StaffResponse mapToStaffResponse(Staff staff) {
        List<StaffSalaryPayment> payments = salaryPaymentRepository.findByStaffIdOrderByPaymentDateDesc(staff.getId());
        double totalPaid = payments.stream().mapToDouble(StaffSalaryPayment::getAmount).sum();
        LocalDateTime lastPayment = payments.isEmpty() ? null : payments.get(0).getPaymentDate();

        return StaffResponse.builder()
                .id(staff.getId())
                .kitchenId(staff.getKitchenId())
                .name(staff.getName())
                .phoneNumber(staff.getPhoneNumber())
                .dateOfBirth(staff.getDateOfBirth())
                .gender(staff.getGender())
                .workingTime(staff.getWorkingTime())
                .salary(staff.getSalary())
                .createdAt(staff.getCreatedAt())
                .updatedAt(staff.getUpdatedAt())
                .totalSalaryPaid(Math.round(totalPaid * 100.0) / 100.0)
                .lastPaymentDate(lastPayment)
                .paymentCount(payments.size())
                .build();
    }

    private StaffSalaryPaymentResponse mapToSalaryPaymentResponse(StaffSalaryPayment p) {
        return StaffSalaryPaymentResponse.builder()
                .id(p.getId())
                .kitchenId(p.getKitchenId())
                .staffId(p.getStaffId())
                .staffName(p.getStaffName())
                .amount(p.getAmount())
                .paymentDate(p.getPaymentDate())
                .paymentMonth(p.getPaymentMonth())
                .paymentMode(p.getPaymentMode())
                .notes(p.getNotes())
                .createdAt(p.getCreatedAt())
                .build();
    }

    private LocalDateTime parseDateTime(String dateStr) {
        if (dateStr == null || dateStr.trim().isEmpty()) {
            return null;
        }
        String trimmed = dateStr.trim();
        try {
            return LocalDateTime.parse(trimmed);
        } catch (Exception ignored) {}
        try {
            return LocalDateTime.parse(trimmed, DateTimeFormatter.ISO_DATE_TIME);
        } catch (Exception ignored) {}
        try {
            return LocalDate.parse(trimmed).atStartOfDay();
        } catch (Exception ignored) {}
        return null;
    }
}
