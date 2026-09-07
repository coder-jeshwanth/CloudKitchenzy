package com.kitchen.backend.repository;

import com.kitchen.backend.entity.RestaurantOrder;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.stereotype.Repository;

import java.time.LocalDateTime;
import java.util.List;
import java.util.Optional;

@Repository
public interface RestaurantOrderRepository extends JpaRepository<RestaurantOrder, Long> {
    List<RestaurantOrder> findAllByOrderByCreatedAtDesc();
    List<RestaurantOrder> findByCreatedAtBetweenOrderByCreatedAtDesc(LocalDateTime start, LocalDateTime end);
    Optional<RestaurantOrder> findByOrderNumber(String orderNumber);
    long countByStatus(String status);
    long countByCreatedAtBetween(LocalDateTime start, LocalDateTime end);
}