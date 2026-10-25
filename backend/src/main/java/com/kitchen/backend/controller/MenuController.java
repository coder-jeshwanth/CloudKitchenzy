package com.kitchen.backend.controller;

import com.kitchen.backend.dto.*;
import com.kitchen.backend.service.MenuService;
import jakarta.validation.Valid;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.multipart.MultipartFile;
import org.springframework.web.server.ResponseStatusException;
import tools.jackson.databind.ObjectMapper;

import java.util.List;

@RestController
@RequestMapping("/api/admin/menu")
public class MenuController {

    @Autowired
    private MenuService menuService;

    // --- Category Endpoints ---

    @PostMapping("/category/add")
    public ResponseEntity<ApiResponse> addCategory(@Valid @RequestBody FoodCategoryAddRequest request) {
        ApiResponse response = menuService.addCategory(request);
        return ResponseEntity.ok(response);
    }

    @GetMapping("/category/all")
    public ResponseEntity<List<FoodCategoryResponse>> getAllCategories() {
        return ResponseEntity.ok(menuService.getAllCategories());
    }

    @PutMapping("/category/{id}")
    public ResponseEntity<ApiResponse> renameCategory(
            @PathVariable("id") Long id,
            @Valid @RequestBody FoodCategoryAddRequest request) {
        return ResponseEntity.ok(menuService.renameCategory(id, request.getName()));
    }

    @DeleteMapping("/category/{id}")
    public ResponseEntity<ApiResponse> deleteCategory(@PathVariable("id") Long id) {
        return ResponseEntity.ok(menuService.deleteCategory(id));
    }

    @PutMapping("/category/reorder")
    public ResponseEntity<ApiResponse> reorderCategories(@RequestBody List<Long> categoryIds) {
        return ResponseEntity.ok(menuService.reorderCategories(categoryIds));
    }

    // --- Food Item Endpoints ---

    @PostMapping(value = "/item/add", consumes = MediaType.MULTIPART_FORM_DATA_VALUE)
    public ResponseEntity<ApiResponse> addFoodItemMultipart(
            @RequestPart("data") String dataJson,
            @RequestPart(value = "image", required = false) MultipartFile image) {
        FoodItemAddRequest request;
        try {
            ObjectMapper mapper = new ObjectMapper();
            request = mapper.readValue(dataJson, FoodItemAddRequest.class);
        } catch (Exception e) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Invalid request JSON: " + e.getMessage());
        }
        return ResponseEntity.ok(menuService.addFoodItem(request, image));
    }

    @PostMapping(value = "/item/add", consumes = MediaType.APPLICATION_JSON_VALUE)
    public ResponseEntity<ApiResponse> addFoodItemJson(@Valid @RequestBody FoodItemAddRequest request) {
        return ResponseEntity.ok(menuService.addFoodItem(request, null));
    }

    @PutMapping(value = "/item/{id}", consumes = MediaType.MULTIPART_FORM_DATA_VALUE)
    public ResponseEntity<ApiResponse> updateFoodItemMultipart(
            @PathVariable("id") Long id,
            @RequestPart("data") String dataJson,
            @RequestPart(value = "image", required = false) MultipartFile image) {
        FoodItemAddRequest request;
        try {
            ObjectMapper mapper = new ObjectMapper();
            request = mapper.readValue(dataJson, FoodItemAddRequest.class);
        } catch (Exception e) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Invalid request JSON: " + e.getMessage());
        }
        return ResponseEntity.ok(menuService.updateFoodItem(id, request, image));
    }

    @PutMapping(value = "/item/{id}", consumes = MediaType.APPLICATION_JSON_VALUE)
    public ResponseEntity<ApiResponse> updateFoodItemJson(
            @PathVariable("id") Long id,
            @Valid @RequestBody FoodItemAddRequest request) {
        return ResponseEntity.ok(menuService.updateFoodItem(id, request, null));
    }

    @GetMapping("/item/all")
    public ResponseEntity<List<FoodItemResponse>> getAllFoodItems() {
        return ResponseEntity.ok(menuService.getAllFoodItems());
    }

    @GetMapping("/item/category/{categoryId}")
    public ResponseEntity<List<FoodItemResponse>> getFoodItemsByCategory(@PathVariable("categoryId") Long categoryId) {
        return ResponseEntity.ok(menuService.getFoodItemsByCategory(categoryId));
    }

    @DeleteMapping("/item/{id}")
    public ResponseEntity<ApiResponse> deleteFoodItem(@PathVariable("id") Long id) {
        return ResponseEntity.ok(menuService.deleteFoodItem(id));
    }

    @PutMapping("/item/reorder")
    public ResponseEntity<ApiResponse> reorderFoodItems(
            @RequestParam(value = "categoryId", required = false) Long categoryId,
            @RequestBody List<Long> itemIds) {
        return ResponseEntity.ok(menuService.reorderFoodItems(categoryId, itemIds));
    }
}
