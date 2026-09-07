package com.kitchen.backend.dto;

import com.fasterxml.jackson.annotation.JsonAlias;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import lombok.AllArgsConstructor;
import lombok.Data;
import lombok.NoArgsConstructor;

@Data
@NoArgsConstructor
@AllArgsConstructor
public class DeliveryAppUpdateRequest {
    private Long id;

    @NotBlank(message = "Name is required")
    private String name;

    @NotNull(message = "Overall percentage is required")
    @JsonAlias({"overallPercentage", "overallPercentrage", "overall_percentage", "Overall_percentage", "commission"})
    private Double overallPercentage;

    @JsonAlias({"profitPercentage", "profit_percentage", "profitPercent", "profit"})
    private Double profitPercentage;

    @JsonAlias({"imageUrl", "image_url", "image", "logoUrl", "logo"})
    private String imageUrl;
}
