package com.kitchen.backend.repository;

import com.kitchen.backend.entity.PackagingPurchase;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.stereotype.Repository;

import java.util.List;

@Repository
public interface PackagingPurchaseRepository extends JpaRepository<PackagingPurchase, Long> {
    List<PackagingPurchase> findByPackagingItemIdOrderByTimestampDesc(Long packagingItemId);
    List<PackagingPurchase> findAllByOrderByTimestampDesc();
    List<PackagingPurchase> findByKitchenIdOrderByTimestampDesc(Long kitchenId);
    List<PackagingPurchase> findByKitchenIdAndPackagingItemIdOrderByTimestampDesc(Long kitchenId, Long packagingItemId);
}
