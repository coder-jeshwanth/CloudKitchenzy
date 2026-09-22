package com.kitchen.backend.repository;

import com.kitchen.backend.entity.RecipeTransaction;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.stereotype.Repository;

import java.util.List;

@Repository
public interface RecipeTransactionRepository extends JpaRepository<RecipeTransaction, Long> {
    List<RecipeTransaction> findByRecipeIdAndKitchenIdOrderByTimestampDesc(Long recipeId, Long kitchenId);
    List<RecipeTransaction> findByKitchenIdOrderByTimestampDesc(Long kitchenId);
    List<RecipeTransaction> findByOrderId(Long orderId);
}
