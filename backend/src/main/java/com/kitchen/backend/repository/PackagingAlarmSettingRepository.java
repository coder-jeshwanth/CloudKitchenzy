package com.kitchen.backend.repository;

import com.kitchen.backend.entity.PackagingAlarmSetting;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.stereotype.Repository;

import java.util.Optional;

@Repository
public interface PackagingAlarmSettingRepository extends JpaRepository<PackagingAlarmSetting, Long> {
    Optional<PackagingAlarmSetting> findByKitchenId(Long kitchenId);
}
