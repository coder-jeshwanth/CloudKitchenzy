package com.kitchen.backend.repository;

import com.kitchen.backend.entity.DeliveryApp;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.stereotype.Repository;

import java.util.List;
import java.util.Optional;

@Repository
public interface DeliveryAppRepository extends JpaRepository<DeliveryApp, Long> {
    Optional<DeliveryApp> findByName(String name);
    Optional<DeliveryApp> findByNameAndKitchenId(String name, Long kitchenId);
    Optional<DeliveryApp> findByIdAndKitchenId(Long id, Long kitchenId);
    List<DeliveryApp> findByKitchenId(Long kitchenId);
}
