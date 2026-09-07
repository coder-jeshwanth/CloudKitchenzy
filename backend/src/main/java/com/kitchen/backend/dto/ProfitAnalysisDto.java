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
public class ProfitAnalysisDto {
    private Long id;

    @JsonAlias({"channelName", "channel_name", "platform", "platformName", "deliveryApp"})
    private String channelName;

    @JsonAlias({"averageMarketPrice", "average_market_price", "avgMarketPrice"})
    private Double averageMarketPrice;

    @JsonAlias({"commissionPercentage", "commission_percentage", "commission"})
    private Double commissionPercentage;

    @JsonAlias({"platformCut", "platform_cut"})
    private Double platformCut;

    @JsonAlias({"netPayout", "net_payout"})
    private Double netPayout;

    @JsonAlias({"projectedProfit", "projected_profit", "profit"})
    private Double projectedProfit;

    @JsonAlias({"profitMarginPercentage", "profit_margin_percentage", "margin"})
    private Double profitMarginPercentage;
}
