package com.kitchen.backend.repository;

import com.kitchen.backend.entity.FoodItemVariant;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.stereotype.Repository;

import java.util.List;

@Repository
public interface FoodItemVariantRepository extends JpaRepository<FoodItemVariant, Long> {
    List<FoodItemVariant> findByFoodItemId(Long foodItemId);
    void deleteByFoodItemId(Long foodItemId);
}
