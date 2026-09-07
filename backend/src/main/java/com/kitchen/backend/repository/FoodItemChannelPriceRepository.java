package com.kitchen.backend.repository;

import com.kitchen.backend.entity.FoodItemChannelPrice;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.stereotype.Repository;

import java.util.List;

@Repository
public interface FoodItemChannelPriceRepository extends JpaRepository<FoodItemChannelPrice, Long> {
    List<FoodItemChannelPrice> findByFoodItemId(Long foodItemId);
    List<FoodItemChannelPrice> findByVariantId(Long variantId);
    void deleteByFoodItemId(Long foodItemId);
    void deleteByVariantId(Long variantId);
}
