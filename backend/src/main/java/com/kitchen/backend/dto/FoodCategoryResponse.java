package com.kitchen.backend.dto;

import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;

import java.time.LocalDateTime;

@Data
@NoArgsConstructor
@AllArgsConstructor
@Builder
public class FoodCategoryResponse {
    private Long id;
    private String name;
    private Integer orderNumber;
    private LocalDateTime createdAt;
    private Integer itemCount;
}
