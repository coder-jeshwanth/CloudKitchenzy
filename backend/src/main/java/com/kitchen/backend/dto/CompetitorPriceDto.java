package com.kitchen.backend.dto;

import com.fasterxml.jackson.annotation.JsonAlias;
import com.fasterxml.jackson.annotation.JsonIgnoreProperties;
import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;

@Data
@NoArgsConstructor
@AllArgsConstructor
@Builder
@JsonIgnoreProperties(ignoreUnknown = true)
public class CompetitorPriceDto {
    private Long id;

    @JsonAlias({"deliveryApp", "delivery_app", "deliveryAppName", "platform"})
    private String deliveryApp;

    @JsonAlias({"restaurantName", "restaurant_name", "name"})
    private String restaurantName;

    private Double price;
}
