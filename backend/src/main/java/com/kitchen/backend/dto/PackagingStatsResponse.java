package com.kitchen.backend.dto;

import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;

@Data
@NoArgsConstructor
@AllArgsConstructor
@Builder
public class PackagingStatsResponse {
    private Long totalContainers;
    private Double totalPurchased;
    private Double totalSold;
    private Double currentStock;
    private Double totalSpent;
}
