package com.kitchen.backend.service;

import com.kitchen.backend.dto.*;
import org.springframework.web.multipart.MultipartFile;

import java.util.List;

public interface InventoryService {
    ApiResponse addCategory(CategoryRequest request);
    ApiResponse addItem(ItemRequest request);
    ApiResponse updateItem(Long id, String name, MultipartFile image);
    List<CategoryResponse> getAllCategoriesWithItems();
    ApiResponse addIncomingInventory(IncomingInventoryRequest request, MultipartFile image);
    ApiResponse addOutgoingInventory(OutgoingInventoryRequest request, MultipartFile image);
    List<IncomingInventoryResponse> getAllIncomingInventory();
    List<OutgoingInventoryResponse> getAllOutgoingInventory();
    List<OutgoingInventoryResponse> getOutgoingInventoryByType(String type);
}
