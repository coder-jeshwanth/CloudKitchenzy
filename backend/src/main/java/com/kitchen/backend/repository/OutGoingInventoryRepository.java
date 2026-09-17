package com.kitchen.backend.repository;

import com.kitchen.backend.entity.OutGoingInventory;
import com.kitchen.backend.entity.TransactionType;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.stereotype.Repository;

import java.util.List;

@Repository
public interface OutGoingInventoryRepository extends JpaRepository<OutGoingInventory, Long> {
    List<OutGoingInventory> findByTransactionType(TransactionType transactionType);
    List<OutGoingInventory> findByOrderId(Long orderId);
    void deleteByOrderId(Long orderId);
    List<OutGoingInventory> findByKitchenId(Long kitchenId);
    List<OutGoingInventory> findByKitchenIdAndTransactionType(Long kitchenId, TransactionType transactionType);
}
