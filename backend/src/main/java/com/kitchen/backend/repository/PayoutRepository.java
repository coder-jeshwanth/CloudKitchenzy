package com.kitchen.backend.repository;

import com.kitchen.backend.entity.Payout;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.stereotype.Repository;

import java.time.LocalDateTime;
import java.util.List;

@Repository
public interface PayoutRepository extends JpaRepository<Payout, Long> {

    List<Payout> findAllByOrderByPayoutDateDesc();

    List<Payout> findByPlatformIgnoreCaseOrderByPayoutDateDesc(String platform);

    List<Payout> findByPayoutDateBetweenOrderByPayoutDateDesc(LocalDateTime start, LocalDateTime end);

    List<Payout> findByPlatformIgnoreCaseAndPayoutDateBetweenOrderByPayoutDateDesc(
            String platform, LocalDateTime start, LocalDateTime end);

    List<Payout> findByKitchenIdOrderByPayoutDateDesc(Long kitchenId);
    List<Payout> findByKitchenIdAndPlatformIgnoreCaseOrderByPayoutDateDesc(Long kitchenId, String platform);
    List<Payout> findByKitchenIdAndPayoutDateBetweenOrderByPayoutDateDesc(Long kitchenId, LocalDateTime start, LocalDateTime end);
    List<Payout> findByKitchenIdAndPlatformIgnoreCaseAndPayoutDateBetweenOrderByPayoutDateDesc(
            Long kitchenId, String platform, LocalDateTime start, LocalDateTime end);
}
