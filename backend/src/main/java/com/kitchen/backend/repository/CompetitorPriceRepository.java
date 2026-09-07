package com.kitchen.backend.repository;

import com.kitchen.backend.entity.CompetitorPrice;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.stereotype.Repository;

import java.util.List;

@Repository
public interface CompetitorPriceRepository extends JpaRepository<CompetitorPrice, Long> {
    List<CompetitorPrice> findByFoodItemId(Long foodItemId);
    void deleteByFoodItemId(Long foodItemId);
}
