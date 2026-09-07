package com.kitchen.backend.repository;

import com.kitchen.backend.entity.LinkFoodItemPackaging;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.stereotype.Repository;

import java.util.List;

@Repository
public interface LinkFoodItemPackagingRepository extends JpaRepository<LinkFoodItemPackaging, Long> {
    List<LinkFoodItemPackaging> findByFoodItemId(Long foodItemId);
    void deleteByFoodItemId(Long foodItemId);
}
