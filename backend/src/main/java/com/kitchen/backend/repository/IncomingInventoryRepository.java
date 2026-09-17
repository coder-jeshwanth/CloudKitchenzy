package com.kitchen.backend.repository;

import com.kitchen.backend.entity.IncomingInventory;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.stereotype.Repository;

import java.util.List;

@Repository
public interface IncomingInventoryRepository extends JpaRepository<IncomingInventory, Long> {
    List<IncomingInventory> findByKitchenId(Long kitchenId);
}
