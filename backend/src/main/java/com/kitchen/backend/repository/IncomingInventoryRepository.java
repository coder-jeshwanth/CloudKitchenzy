package com.kitchen.backend.repository;

import com.kitchen.backend.entity.IncomingInventory;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.stereotype.Repository;

@Repository
public interface IncomingInventoryRepository extends JpaRepository<IncomingInventory, Long> {
}
