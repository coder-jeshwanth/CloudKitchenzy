package com.kitchen.backend.dto;

import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;

import java.util.List;

@Data
@NoArgsConstructor
@AllArgsConstructor
@Builder
public class PackagingContainerHistoryResponse {
    private Long containerId;
    private String containerName;
    private String unitType;
    private Double totalPurchasedCount;
    private Double totalAmountInvested;
    private Double currentStock;
    private List<PackagingPurchaseResponse> purchases;
}
