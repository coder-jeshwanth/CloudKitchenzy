package com.kitchen.backend.dto;

import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;

@Data
@NoArgsConstructor
@AllArgsConstructor
@Builder
public class DeliveryAppResponse {
    private Long id;
    private String name;
    private Double overallPercentage;
    private Double profitPercentage;
    private String imageUrl;

    public String getLogoUrl() {
        return imageUrl;
    }

    public Double getOverallPercentrage() {
        return overallPercentage;
    }

    public Double getCommission() {
        return overallPercentage;
    }

    public Double getOverallCommission() {
        return overallPercentage;
    }
}
