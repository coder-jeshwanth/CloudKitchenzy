package com.kitchen.backend.entity;

import jakarta.persistence.*;
import lombok.*;

@Entity
@Table(name = "delivery_apps")
@Data
@NoArgsConstructor
@AllArgsConstructor
@Builder
public class DeliveryApp {
    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(nullable = false, unique = true)
    private String name;

    @Column(name = "overall_commission", nullable = false)
    private Double overallCommission;

    @Column(name = "profit_percentage")
    private Double profitPercentage;

    @Column(name = "image_url", columnDefinition = "TEXT")
    private String imageUrl;
}
