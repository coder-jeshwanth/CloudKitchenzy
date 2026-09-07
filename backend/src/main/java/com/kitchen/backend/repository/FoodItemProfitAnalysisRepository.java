package com.kitchen.backend.repository;

import com.kitchen.backend.entity.FoodItemProfitAnalysis;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.stereotype.Repository;

import java.util.List;

@Repository
public interface FoodItemProfitAnalysisRepository extends JpaRepository<FoodItemProfitAnalysis, Long> {
    List<FoodItemProfitAnalysis> findByFoodItemId(Long foodItemId);
    void deleteByFoodItemId(Long foodItemId);
}
