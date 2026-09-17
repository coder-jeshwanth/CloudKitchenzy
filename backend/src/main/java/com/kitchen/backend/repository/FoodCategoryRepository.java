package com.kitchen.backend.repository;

import com.kitchen.backend.entity.FoodCategory;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.stereotype.Repository;

import java.util.List;
import java.util.Optional;

@Repository
public interface FoodCategoryRepository extends JpaRepository<FoodCategory, Long> {
    Optional<FoodCategory> findByName(String name);
    List<FoodCategory> findAllByOrderByOrderNumberAsc();
    Optional<FoodCategory> findByNameAndKitchenId(String name, Long kitchenId);
    List<FoodCategory> findByKitchenIdOrderByOrderNumberAsc(Long kitchenId);
}
