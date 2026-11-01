package com.kitchen.backend.repository;

import com.kitchen.backend.entity.RestaurantOrder;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;
import org.springframework.stereotype.Repository;

import java.time.LocalDateTime;
import java.util.List;
import java.util.Optional;

@Repository
public interface RestaurantOrderRepository extends JpaRepository<RestaurantOrder, Long> {
    List<RestaurantOrder> findAllByOrderByCreatedAtDesc();
    List<RestaurantOrder> findByCreatedAtBetweenOrderByCreatedAtDesc(LocalDateTime start, LocalDateTime end);
    Optional<RestaurantOrder> findByOrderNumber(String orderNumber);
    long countByStatus(String status);
    long countByCreatedAtBetween(LocalDateTime start, LocalDateTime end);

    @Query("SELECT r FROM RestaurantOrder r WHERE (r.kitchenId = :kitchenId OR (:kitchenId = 1L AND r.kitchenId IS NULL)) ORDER BY r.createdAt DESC")
    List<RestaurantOrder> findByKitchenIdOrderByCreatedAtDesc(@Param("kitchenId") Long kitchenId);

    @Query("SELECT r FROM RestaurantOrder r WHERE (r.kitchenId = :kitchenId OR (:kitchenId = 1L AND r.kitchenId IS NULL)) AND r.createdAt BETWEEN :start AND :end ORDER BY r.createdAt DESC")
    List<RestaurantOrder> findByKitchenIdAndCreatedAtBetweenOrderByCreatedAtDesc(@Param("kitchenId") Long kitchenId, @Param("start") LocalDateTime start, @Param("end") LocalDateTime end);

    @Query("SELECT r FROM RestaurantOrder r WHERE (r.kitchenId = :kitchenId OR (:kitchenId = 1L AND r.kitchenId IS NULL)) AND r.id = :id")
    Optional<RestaurantOrder> findByIdAndKitchenId(@Param("id") Long id, @Param("kitchenId") Long kitchenId);

    @Query("SELECT r FROM RestaurantOrder r WHERE (r.kitchenId = :kitchenId OR (:kitchenId = 1L AND r.kitchenId IS NULL)) AND r.orderNumber = :orderNumber")
    Optional<RestaurantOrder> findByOrderNumberAndKitchenId(@Param("orderNumber") String orderNumber, @Param("kitchenId") Long kitchenId);

    @Query("SELECT r FROM RestaurantOrder r WHERE (r.kitchenId = :kitchenId OR (:kitchenId = 1L AND r.kitchenId IS NULL)) AND r.externalOrderId = :externalOrderId")
    Optional<RestaurantOrder> findByKitchenIdAndExternalOrderId(@Param("kitchenId") Long kitchenId, @Param("externalOrderId") String externalOrderId);

    @Query("SELECT r.externalOrderId FROM RestaurantOrder r WHERE (r.kitchenId = :kitchenId OR (:kitchenId = 1L AND r.kitchenId IS NULL)) AND r.externalOrderId IS NOT NULL")
    List<String> findExistingExternalOrderIds(@Param("kitchenId") Long kitchenId);

    @Query("SELECT count(r) FROM RestaurantOrder r WHERE (r.kitchenId = :kitchenId OR (:kitchenId = 1L AND r.kitchenId IS NULL)) AND r.status = :status")
    long countByKitchenIdAndStatus(@Param("kitchenId") Long kitchenId, @Param("status") String status);

    @Query("SELECT count(r) FROM RestaurantOrder r WHERE (r.kitchenId = :kitchenId OR (:kitchenId = 1L AND r.kitchenId IS NULL)) AND r.createdAt BETWEEN :start AND :end")
    long countByKitchenIdAndCreatedAtBetween(@Param("kitchenId") Long kitchenId, @Param("start") LocalDateTime start, @Param("end") LocalDateTime end);

    @Query("SELECT r.orderNumber FROM RestaurantOrder r WHERE r.orderNumber LIKE :prefix")
    List<String> findOrderNumbersByPrefix(@Param("prefix") String prefix);
}