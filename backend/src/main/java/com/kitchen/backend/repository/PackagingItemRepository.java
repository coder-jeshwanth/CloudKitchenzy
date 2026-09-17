package com.kitchen.backend.repository;

import com.kitchen.backend.entity.PackagingItem;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.stereotype.Repository;

import java.util.List;
import java.util.Optional;

@Repository
public interface PackagingItemRepository extends JpaRepository<PackagingItem, Long> {
    Optional<PackagingItem> findByName(String name);
    List<PackagingItem> findAllByOrderByCreatedAtDesc();
    Optional<PackagingItem> findByNameAndKitchenId(String name, Long kitchenId);
    List<PackagingItem> findByKitchenIdOrderByCreatedAtDesc(Long kitchenId);
}
