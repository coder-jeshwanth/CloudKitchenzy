package com.kitchen.backend.repository;

import com.kitchen.backend.entity.LinkFoodItemVariantPackaging;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.stereotype.Repository;

import java.util.List;

@Repository
public interface LinkFoodItemVariantPackagingRepository extends JpaRepository<LinkFoodItemVariantPackaging, Long> {
    List<LinkFoodItemVariantPackaging> findByVariantId(Long variantId);
    void deleteByVariantId(Long variantId);
}
