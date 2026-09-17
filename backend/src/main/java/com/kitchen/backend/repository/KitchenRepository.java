package com.kitchen.backend.repository;

import com.kitchen.backend.entity.Kitchen;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.stereotype.Repository;

import java.util.List;
import java.util.Optional;

@Repository
public interface KitchenRepository extends JpaRepository<Kitchen, Long> {
    Optional<Kitchen> findFirstByUserId(Long userId);
    List<Kitchen> findByUserId(Long userId);
    Optional<Kitchen> findByName(String name);
}
