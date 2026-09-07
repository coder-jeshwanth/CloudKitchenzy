package com.kitchen.backend.repository;

import com.kitchen.backend.entity.LinkFoodItemVariantInventory;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.stereotype.Repository;

import java.util.List;

@Repository
public interface LinkFoodItemVariantInventoryRepository extends JpaRepository<LinkFoodItemVariantInventory, Long> {
    List<LinkFoodItemVariantInventory> findByVariantId(Long variantId);
    void deleteByVariantId(Long variantId);
}
