package com.kitchen.backend.controller;

import com.kitchen.backend.dto.KitchenDto;
import com.kitchen.backend.dto.KitchenRequest;
import com.kitchen.backend.entity.Kitchen;
import com.kitchen.backend.service.KitchenContextService;
import lombok.RequiredArgsConstructor;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

@RestController
@RequestMapping("/api/admin/kitchen")
@RequiredArgsConstructor
public class KitchenController {

    private final KitchenContextService kitchenContextService;

    @GetMapping
    public ResponseEntity<KitchenDto> getCurrentKitchen() {
        Kitchen kitchen = kitchenContextService.getCurrentKitchen();
        if (kitchen == null) {
            return ResponseEntity.notFound().build();
        }
        KitchenDto dto = KitchenDto.builder()
                .id(kitchen.getId())
                .name(kitchen.getName())
                .userId(kitchen.getUserId())
                .createdAt(kitchen.getCreatedAt())
                .updatedAt(kitchen.getUpdatedAt())
                .build();
        return ResponseEntity.ok(dto);
    }

    @PostMapping
    public ResponseEntity<KitchenDto> updateKitchen(@RequestBody KitchenRequest request) {
        String name = (request != null && request.getName() != null) ? request.getName().trim() : "";
        if (name.isEmpty()) {
            return ResponseEntity.badRequest().build();
        }
        Kitchen kitchen = kitchenContextService.updateKitchenName(name);
        KitchenDto dto = KitchenDto.builder()
                .id(kitchen.getId())
                .name(kitchen.getName())
                .userId(kitchen.getUserId())
                .createdAt(kitchen.getCreatedAt())
                .updatedAt(kitchen.getUpdatedAt())
                .build();
        return ResponseEntity.ok(dto);
    }

    @PutMapping
    public ResponseEntity<KitchenDto> putKitchen(@RequestBody KitchenRequest request) {
        return updateKitchen(request);
    }
}
