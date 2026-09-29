package com.kitchen.backend.service;

import com.kitchen.backend.dto.*;
import org.springframework.web.multipart.MultipartFile;

import java.util.List;

public interface RecipeService {
    List<RecipeResponse> getAllRecipes(String status);
    RecipeStatsResponse getRecipeStats();
    RecipeResponse getRecipeById(Long id);
    RecipeResponse addRecipe(RecipeRequest request, MultipartFile image);
    RecipeResponse updateRecipe(Long id, RecipeRequest request, MultipartFile image);
    ApiResponse toggleRecipeStatus(Long id);
    ApiResponse deleteRecipe(Long id);
    RecipeTransactionResponse recordTransaction(Long recipeId, RecipeTransactionRequest request);
    List<RecipeTransactionResponse> getRecipeTransactions(Long recipeId);
    List<RecipeTransactionResponse> getAllRecipeTransactions();
}
