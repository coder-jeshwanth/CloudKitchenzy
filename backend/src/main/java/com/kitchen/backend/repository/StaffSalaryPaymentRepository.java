package com.kitchen.backend.repository;

import com.kitchen.backend.entity.StaffSalaryPayment;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.stereotype.Repository;

import java.util.List;

@Repository
public interface StaffSalaryPaymentRepository extends JpaRepository<StaffSalaryPayment, Long> {
    List<StaffSalaryPayment> findByKitchenIdOrderByPaymentDateDesc(Long kitchenId);
    List<StaffSalaryPayment> findByKitchenIdAndStaffIdOrderByPaymentDateDesc(Long kitchenId, Long staffId);
    List<StaffSalaryPayment> findByStaffIdOrderByPaymentDateDesc(Long staffId);
}
