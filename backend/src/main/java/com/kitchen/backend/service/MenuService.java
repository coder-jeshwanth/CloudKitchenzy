package com.kitchen.backend.service;

import com.kitchen.backend.dto.*;
import org.springframework.web.multipart.MultipartFile;

import java.util.List;

public interface MenuService {
    ApiResponse addCategory(FoodCategoryAddRequest request);
    List<FoodCategoryResponse> getAllCategories();
    ApiResponse renameCategory(Long id, String newName);
    ApiResponse deleteCategory(Long id);
    ApiResponse reorderCategories(List<Long> categoryIds);

    ApiResponse addFoodItem(FoodItemAddRequest request, MultipartFile image);
    ApiResponse updateFoodItem(Long id, FoodItemAddRequest request, MultipartFile image);
    List<FoodItemResponse> getAllFoodItems();
    List<FoodItemResponse> getFoodItemsByCategory(Long categoryId);
    ApiResponse deleteFoodItem(Long id);
    ApiResponse reorderFoodItems(Long categoryId, List<Long> itemIds);
}
