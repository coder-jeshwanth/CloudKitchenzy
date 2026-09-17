package com.kitchen.backend.service;

import com.kitchen.backend.entity.Kitchen;
import com.kitchen.backend.entity.User;
import com.kitchen.backend.repository.KitchenRepository;
import jakarta.servlet.http.HttpServletRequest;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.stereotype.Service;
import org.springframework.web.context.request.RequestContextHolder;
import org.springframework.web.context.request.ServletRequestAttributes;

import java.time.LocalDateTime;
import java.util.Optional;

@Service
@RequiredArgsConstructor
@Slf4j
public class KitchenContextService {

    private final KitchenRepository kitchenRepository;

    public Long getCurrentKitchenId() {
        Kitchen kitchen = getCurrentKitchen();
        return kitchen != null ? kitchen.getId() : 1L;
    }

    public Kitchen getCurrentKitchen() {
        User user = getCurrentUser();
        if (user != null && user.getId() != null) {
            Optional<Kitchen> userKitchen = kitchenRepository.findFirstByUserId(user.getId());
            if (userKitchen.isPresent()) {
                return userKitchen.get();
            }
            // If user 1, return kitchen 1 if present
            if (user.getId().equals(1L)) {
                return kitchenRepository.findById(1L).orElse(null);
            }
            // Fallback to kitchen 1 if user doesn't have their own kitchen yet
            return kitchenRepository.findById(1L).orElse(null);
        }

        // Fallback to kitchen id 1 if present
        return kitchenRepository.findById(1L).orElse(null);
    }

    public Kitchen updateKitchenName(String name) {
        Kitchen kitchen = getCurrentKitchen();
        if (kitchen == null) {
            User user = getCurrentUser();
            Long userId = (user != null && user.getId() != null) ? user.getId() : 1L;
            kitchen = createDefaultKitchen(userId, name);
        } else {
            kitchen.setName(name);
            kitchen.setUpdatedAt(LocalDateTime.now());
            kitchen = kitchenRepository.save(kitchen);
        }
        return kitchen;
    }

    public User getCurrentUser() {
        ServletRequestAttributes attributes = (ServletRequestAttributes) RequestContextHolder.getRequestAttributes();
        if (attributes != null) {
            HttpServletRequest request = attributes.getRequest();
            Object userObj = request.getAttribute("currentUser");
            if (userObj instanceof User) {
                return (User) userObj;
            }
        }
        return null;
    }

    private Kitchen createDefaultKitchen(Long userId, String name) {
        Kitchen kitchen = Kitchen.builder()
                .name(name)
                .userId(userId)
                .createdAt(LocalDateTime.now())
                .updatedAt(LocalDateTime.now())
                .build();
        return kitchenRepository.save(kitchen);
    }
}
