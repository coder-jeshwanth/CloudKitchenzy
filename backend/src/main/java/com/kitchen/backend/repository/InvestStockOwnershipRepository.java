package com.kitchen.backend.repository;

import com.kitchen.backend.entity.InvestStockOwnership;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.stereotype.Repository;

import java.util.List;
import java.util.Optional;

@Repository
public interface InvestStockOwnershipRepository extends JpaRepository<InvestStockOwnership, Long> {
    List<InvestStockOwnership> findByKitchenIdOrderByTimestampDescIdDesc(Long kitchenId);
    List<InvestStockOwnership> findByPartnerIdAndKitchenIdOrderByTimestampDescIdDesc(Long partnerId, Long kitchenId);
    Optional<InvestStockOwnership> findByIdAndKitchenId(Long id, Long kitchenId);
    void deleteByPlanIdAndKitchenId(Long planId, Long kitchenId);
    void deleteByPartnerIdAndKitchenId(Long partnerId, Long kitchenId);
}
