package com.kitchen.backend.repository;

import com.kitchen.backend.entity.InvestPartner;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.stereotype.Repository;

import java.util.List;
import java.util.Optional;

@Repository
public interface InvestPartnerRepository extends JpaRepository<InvestPartner, Long> {
    List<InvestPartner> findByKitchenIdOrderByCreatedAtDescIdDesc(Long kitchenId);
    Optional<InvestPartner> findByIdAndKitchenId(Long id, Long kitchenId);
}
