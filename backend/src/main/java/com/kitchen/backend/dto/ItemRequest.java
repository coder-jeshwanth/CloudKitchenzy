package com.kitchen.backend.dto;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import lombok.AllArgsConstructor;
import lombok.Data;
import lombok.NoArgsConstructor;

@Data
@NoArgsConstructor
@AllArgsConstructor
public class ItemRequest {
    @NotNull(message = "Inventory Category ID is required")
    private Long inventoryCategoryID;

    @NotBlank(message = "Item name is required")
    private String name;
}
