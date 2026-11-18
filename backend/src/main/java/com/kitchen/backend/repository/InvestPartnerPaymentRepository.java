package com.kitchen.backend.repository;

import com.kitchen.backend.entity.InvestPartnerPayment;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.stereotype.Repository;

import java.util.List;
import java.util.Optional;

@Repository
public interface InvestPartnerPaymentRepository extends JpaRepository<InvestPartnerPayment, Long> {
    List<InvestPartnerPayment> findByKitchenIdOrderByPaidAtDescIdDesc(Long kitchenId);
    List<InvestPartnerPayment> findByPlanIdAndKitchenIdOrderByPaidAtDescIdDesc(Long planId, Long kitchenId);
    List<InvestPartnerPayment> findByPartnerIdAndKitchenIdOrderByPaidAtDescIdDesc(Long partnerId, Long kitchenId);
    Optional<InvestPartnerPayment> findByIdAndKitchenId(Long id, Long kitchenId);
    void deleteByPlanIdAndKitchenId(Long planId, Long kitchenId);
    void deleteByPartnerIdAndKitchenId(Long partnerId, Long kitchenId);
}
