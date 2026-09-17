package com.kitchen.backend.repository;

import com.kitchen.backend.entity.InventoryCategory;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.stereotype.Repository;

import java.util.List;
import java.util.Optional;

@Repository
public interface InventoryCategoryRepository extends JpaRepository<InventoryCategory, Long> {
    Optional<InventoryCategory> findByName(String name);
    Optional<InventoryCategory> findByNameAndKitchenId(String name, Long kitchenId);
    List<InventoryCategory> findByKitchenId(Long kitchenId);
}
