package com.kitchen.backend.repository;

import com.kitchen.backend.entity.MenuCategoryLinkage;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.stereotype.Repository;

import java.util.List;

@Repository
public interface MenuCategoryLinkageRepository extends JpaRepository<MenuCategoryLinkage, Long> {
    List<MenuCategoryLinkage> findByFoodCategoryId(Long foodCategoryId);
    List<MenuCategoryLinkage> findByFoodItemId(Long foodItemId);
    void deleteByFoodItemId(Long foodItemId);
    void deleteByFoodCategoryId(Long foodCategoryId);
}
