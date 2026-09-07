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
public class ChannelPriceDto {
    private Long id;

    @JsonAlias({"channelName", "channel_name", "platform", "platformName", "deliveryApp"})
    private String channelName;

    private Double price;

    @JsonAlias({"commissionPercentage", "commission_percentage", "commission"})
    private Double commissionPercentage;

    @JsonAlias({"profitAmount", "profit_amount", "profit"})
    private Double profitAmount;

    @JsonAlias({"variantId", "variant_id"})
    private Long variantId;

    @JsonAlias({"variantName", "variant_name"})
    private String variantName;
}
