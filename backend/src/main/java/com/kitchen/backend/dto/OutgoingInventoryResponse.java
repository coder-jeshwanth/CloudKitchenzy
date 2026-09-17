package com.kitchen.backend.dto;

import com.kitchen.backend.entity.UnitType;
import lombok.*;
import java.time.LocalDateTime;

@Data
@NoArgsConstructor
@AllArgsConstructor
@Builder
public class OutgoingInventoryResponse {
    private Long id;
    private LocalDateTime timestamp;
    private String transactionType;
    private Long categoryId;
    private String categoryName;
    private Long itemId;
    private String itemName;
    private Double unitSize;
    private UnitType unitType;
    private Double amount;
    private String imageUrl;
    private Long orderId;
    private String platform;
}
