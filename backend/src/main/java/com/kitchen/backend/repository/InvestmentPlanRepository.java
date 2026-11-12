package com.kitchen.backend.repository;

import com.kitchen.backend.entity.InvestmentPlan;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.stereotype.Repository;

import java.util.List;
import java.util.Optional;

@Repository
public interface InvestmentPlanRepository extends JpaRepository<InvestmentPlan, Long> {
    List<InvestmentPlan> findByKitchenIdOrderByCreatedAtDescIdDesc(Long kitchenId);
    Optional<InvestmentPlan> findByIdAndKitchenId(Long id, Long kitchenId);
    List<InvestmentPlan> findByPartnerIdAndKitchenId(Long partnerId, Long kitchenId);
    void deleteByPartnerIdAndKitchenId(Long partnerId, Long kitchenId);
}
