package com.kitchen.backend.repository;

import com.kitchen.backend.entity.DeliveryApp;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.stereotype.Repository;

import java.util.Optional;

@Repository
public interface DeliveryAppRepository extends JpaRepository<DeliveryApp, Long> {
    Optional<DeliveryApp> findByName(String name);
}
