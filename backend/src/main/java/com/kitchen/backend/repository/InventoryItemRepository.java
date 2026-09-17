package com.kitchen.backend.repository;

import com.kitchen.backend.entity.InventoryItem;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.stereotype.Repository;

import java.util.List;
import java.util.Optional;

@Repository
public interface InventoryItemRepository extends JpaRepository<InventoryItem, Long> {
    List<InventoryItem> findByCategoryId(Long categoryId);
    Optional<InventoryItem> findByCategoryIdAndName(Long categoryId, String name);
    List<InventoryItem> findByKitchenId(Long kitchenId);
    List<InventoryItem> findByKitchenIdAndCategoryId(Long kitchenId, Long categoryId);
    Optional<InventoryItem> findByKitchenIdAndCategoryIdAndName(Long kitchenId, Long categoryId, String name);
}
