package com.kitchen.backend.repository;

import com.kitchen.backend.entity.FoodItem;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.stereotype.Repository;

import java.util.List;
import java.util.Optional;

@Repository
public interface FoodItemRepository extends JpaRepository<FoodItem, Long> {
    Optional<FoodItem> findByName(String name);
    Optional<FoodItem> findByNameAndKitchenId(String name, Long kitchenId);
    List<FoodItem> findByKitchenId(Long kitchenId);
}
