package com.kitchen.backend.repository;

import com.kitchen.backend.entity.ConditionMarkup;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.stereotype.Repository;

import java.util.List;

@Repository
public interface ConditionMarkupRepository extends JpaRepository<ConditionMarkup, Long> {
    List<ConditionMarkup> findByFoodItemId(Long foodItemId);
    void deleteByFoodItemId(Long foodItemId);
}
