package com.kitchen.backend.controller;

import com.kitchen.backend.dto.*;
import com.kitchen.backend.service.InventoryService;
import jakarta.validation.Valid;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

import java.util.List;

@RestController
@RequestMapping("/api/admin")
public class InventoryController {

    @Autowired
    private InventoryService inventoryService;

    @PostMapping("/inventoryCategory/add")
    public ResponseEntity<ApiResponse> addCategory(@Valid @RequestBody CategoryRequest request) {
        ApiResponse response = inventoryService.addCategory(request);
        return ResponseEntity.ok(response);
    }

    @PostMapping("/inventoryItem/add")
    public ResponseEntity<ApiResponse> addItem(@Valid @RequestBody ItemRequest request) {
        ApiResponse response = inventoryService.addItem(request);
        return ResponseEntity.ok(response);
    }

    @PutMapping(value = "/inventoryItem/update/{id}", consumes = org.springframework.http.MediaType.MULTIPART_FORM_DATA_VALUE)
    public ResponseEntity<ApiResponse> updateItem(
            @PathVariable("id") Long id,
            @RequestParam(value = "name", required = false) String name,
            @RequestPart(value = "image", required = false) org.springframework.web.multipart.MultipartFile image) {
        ApiResponse response = inventoryService.updateItem(id, name, image);
        return ResponseEntity.ok(response);
    }

    @GetMapping("/inventoryCategory/all")
    public ResponseEntity<List<CategoryResponse>> getAllCategoriesWithItems() {
        List<CategoryResponse> response = inventoryService.getAllCategoriesWithItems();
        return ResponseEntity.ok(response);
    }

    @PostMapping(value = "/Incoming_Inventory/add", consumes = org.springframework.http.MediaType.MULTIPART_FORM_DATA_VALUE)
    public ResponseEntity<ApiResponse> addIncomingInventory(
            @RequestPart("data") String dataJson,
            @RequestPart(value = "image", required = false) org.springframework.web.multipart.MultipartFile image) {
        
        IncomingInventoryRequest request;
        try {
            tools.jackson.databind.ObjectMapper mapper = new tools.jackson.databind.ObjectMapper();
            request = mapper.readValue(dataJson, IncomingInventoryRequest.class);
        } catch (Exception e) {
            throw new org.springframework.web.server.ResponseStatusException(org.springframework.http.HttpStatus.BAD_REQUEST, "Invalid request JSON data: " + e.getMessage());
        }
        
        ApiResponse response = inventoryService.addIncomingInventory(request, image);
        return ResponseEntity.ok(response);
    }

    @PostMapping(value = "/outgoing_Inventory/add", consumes = org.springframework.http.MediaType.MULTIPART_FORM_DATA_VALUE)
    public ResponseEntity<ApiResponse> addOutgoingInventory(
            @RequestPart("data") String dataJson,
            @RequestPart(value = "image", required = false) org.springframework.web.multipart.MultipartFile image) {
        
        OutgoingInventoryRequest request;
        try {
            tools.jackson.databind.ObjectMapper mapper = new tools.jackson.databind.ObjectMapper();
            request = mapper.readValue(dataJson, OutgoingInventoryRequest.class);
        } catch (Exception e) {
            throw new org.springframework.web.server.ResponseStatusException(org.springframework.http.HttpStatus.BAD_REQUEST, "Invalid request JSON data: " + e.getMessage());
        }
        
        ApiResponse response = inventoryService.addOutgoingInventory(request, image);
        return ResponseEntity.ok(response);
    }

    @GetMapping("/Incoming_Inventory/all")
    public ResponseEntity<List<IncomingInventoryResponse>> getAllIncomingInventory() {
        return ResponseEntity.ok(inventoryService.getAllIncomingInventory());
    }

    @GetMapping("/outgoing_Inventory/all")
    public ResponseEntity<List<OutgoingInventoryResponse>> getAllOutgoingInventory() {
        return ResponseEntity.ok(inventoryService.getAllOutgoingInventory());
    }

    @GetMapping("/outgoing_Inventory/type/{type}")
    public ResponseEntity<List<OutgoingInventoryResponse>> getOutgoingInventoryByType(@PathVariable("type") String type) {
        return ResponseEntity.ok(inventoryService.getOutgoingInventoryByType(type));
    }
}
