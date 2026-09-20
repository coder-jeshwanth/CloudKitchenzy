package com.kitchen.backend.repository;

import com.kitchen.backend.entity.LinkFoodItemRecipe;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.stereotype.Repository;

import java.util.List;

@Repository
public interface LinkFoodItemRecipeRepository extends JpaRepository<LinkFoodItemRecipe, Long> {
    List<LinkFoodItemRecipe> findByFoodItemId(Long foodItemId);
    List<LinkFoodItemRecipe> findByFoodItemIdAndVariantIsNull(Long foodItemId);
    List<LinkFoodItemRecipe> findByVariantId(Long variantId);
    void deleteByFoodItemId(Long foodItemId);
    void deleteByVariantId(Long variantId);
}
