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
public class PackagingAlarmActiveResponse {
    private Boolean hasAlarm;
    private String audioUrl;
    private String audioOriginalName;
    private List<PackagingAlarmItemDto> alertItems;
}
