package com.kitchen.backend.dto;

import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;

@Data
@NoArgsConstructor
@AllArgsConstructor
@Builder
public class OrderCoverDto {
    private Long packagingId;
    private String packagingName;
    private Double price;
    private Integer quantity;
}
