package com.kitchen.backend.repository;

import com.kitchen.backend.entity.Recipe;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.stereotype.Repository;

import java.util.List;
import java.util.Optional;

@Repository
public interface RecipeRepository extends JpaRepository<Recipe, Long> {
    List<Recipe> findByKitchenIdOrderByCreatedAtDesc(Long kitchenId);
    List<Recipe> findByKitchenIdAndIsActiveOrderByCreatedAtDesc(Long kitchenId, Boolean isActive);
    Optional<Recipe> findByIdAndKitchenId(Long id, Long kitchenId);
    long countByKitchenId(Long kitchenId);
    long countByKitchenIdAndIsActive(Long kitchenId, Boolean isActive);
}
