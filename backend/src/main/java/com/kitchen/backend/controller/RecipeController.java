package com.kitchen.backend.controller;

import com.kitchen.backend.dto.*;
import com.kitchen.backend.service.RecipeService;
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
@RequestMapping("/api/admin/recipes")
public class RecipeController {

    @Autowired
    private RecipeService recipeService;

    @GetMapping("/all")
    public ResponseEntity<List<RecipeResponse>> getAllRecipes(@RequestParam(value = "status", required = false) String status) {
        return ResponseEntity.ok(recipeService.getAllRecipes(status));
    }

    @GetMapping("/stats")
    public ResponseEntity<RecipeStatsResponse> getRecipeStats() {
        return ResponseEntity.ok(recipeService.getRecipeStats());
    }

    @GetMapping("/{id}")
    public ResponseEntity<RecipeResponse> getRecipeById(@PathVariable("id") Long id) {
        return ResponseEntity.ok(recipeService.getRecipeById(id));
    }

    @PostMapping(value = "/add", consumes = MediaType.MULTIPART_FORM_DATA_VALUE)
    public ResponseEntity<RecipeResponse> addRecipeMultipart(
            @RequestPart("data") String dataJson,
            @RequestPart(value = "image", required = false) MultipartFile image) {
        RecipeRequest request;
        try {
            ObjectMapper mapper = new ObjectMapper();
            request = mapper.readValue(dataJson, RecipeRequest.class);
        } catch (Exception e) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Invalid request JSON: " + e.getMessage());
        }
        return ResponseEntity.ok(recipeService.addRecipe(request, image));
    }

    @PostMapping(value = "/add", consumes = MediaType.APPLICATION_JSON_VALUE)
    public ResponseEntity<RecipeResponse> addRecipeJson(@Valid @RequestBody RecipeRequest request) {
        return ResponseEntity.ok(recipeService.addRecipe(request, null));
    }

    @PutMapping(value = "/{id}", consumes = MediaType.MULTIPART_FORM_DATA_VALUE)
    public ResponseEntity<RecipeResponse> updateRecipeMultipart(
            @PathVariable("id") Long id,
            @RequestPart("data") String dataJson,
            @RequestPart(value = "image", required = false) MultipartFile image) {
        RecipeRequest request;
        try {
            ObjectMapper mapper = new ObjectMapper();
            request = mapper.readValue(dataJson, RecipeRequest.class);
        } catch (Exception e) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Invalid request JSON: " + e.getMessage());
        }
        return ResponseEntity.ok(recipeService.updateRecipe(id, request, image));
    }

    @PutMapping(value = "/{id}", consumes = MediaType.APPLICATION_JSON_VALUE)
    public ResponseEntity<RecipeResponse> updateRecipeJson(
            @PathVariable("id") Long id,
            @Valid @RequestBody RecipeRequest request) {
        return ResponseEntity.ok(recipeService.updateRecipe(id, request, null));
    }

    @PatchMapping("/{id}/status")
    public ResponseEntity<ApiResponse> toggleRecipeStatus(@PathVariable("id") Long id) {
        return ResponseEntity.ok(recipeService.toggleRecipeStatus(id));
    }

    @DeleteMapping("/{id}")
    public ResponseEntity<ApiResponse> deleteRecipe(@PathVariable("id") Long id) {
        return ResponseEntity.ok(recipeService.deleteRecipe(id));
    }

    @PostMapping("/{id}/transaction")
    public ResponseEntity<RecipeTransactionResponse> recordTransaction(
            @PathVariable("id") Long id,
            @Valid @RequestBody RecipeTransactionRequest request) {
        return ResponseEntity.ok(recipeService.recordTransaction(id, request));
    }

    @GetMapping("/transactions/all")
    public ResponseEntity<List<RecipeTransactionResponse>> getAllRecipeTransactions() {
        return ResponseEntity.ok(recipeService.getAllRecipeTransactions());
    }

    @GetMapping("/{id}/transactions")
    public ResponseEntity<List<RecipeTransactionResponse>> getRecipeTransactions(@PathVariable("id") Long id) {
        return ResponseEntity.ok(recipeService.getRecipeTransactions(id));
    }
}
