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
}
