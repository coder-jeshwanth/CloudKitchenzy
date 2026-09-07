package com.kitchen.backend.repository;

import com.kitchen.backend.entity.RestaurantOrderItem;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.stereotype.Repository;

import java.util.List;

@Repository
public interface RestaurantOrderItemRepository extends JpaRepository<RestaurantOrderItem, Long> {
    List<RestaurantOrderItem> findByOrderId(Long orderId);
}