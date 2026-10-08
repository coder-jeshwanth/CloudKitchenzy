package com.kitchen.backend.dto;

import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;

@Data
@NoArgsConstructor
@AllArgsConstructor
@Builder
public class PackagingAlarmItemDto {
    private Long id;
    private String name;
    private Double currentStock;
    private Double stockReminder;
    private String unitType;
    private String imageUrl;
}
