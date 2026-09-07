package com.kitchen.backend.repository;

import com.kitchen.backend.entity.LinkFoodItemInventory;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.stereotype.Repository;

import java.util.List;

@Repository
public interface LinkFoodItemInventoryRepository extends JpaRepository<LinkFoodItemInventory, Long> {
    List<LinkFoodItemInventory> findByFoodItemId(Long foodItemId);
    void deleteByFoodItemId(Long foodItemId);
}
