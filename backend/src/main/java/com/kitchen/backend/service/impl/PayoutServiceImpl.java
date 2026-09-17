package com.kitchen.backend.service.impl;

import com.kitchen.backend.dto.ApiResponse;
import com.kitchen.backend.dto.PayoutCreateRequest;
import com.kitchen.backend.dto.PayoutResponse;
import com.kitchen.backend.entity.Payout;
import com.kitchen.backend.repository.PayoutRepository;
import com.kitchen.backend.service.PayoutService;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;

import java.time.LocalDate;
import java.time.LocalDateTime;
import java.time.format.DateTimeFormatter;
import java.util.List;
import java.util.stream.Collectors;

@Service
public class PayoutServiceImpl implements PayoutService {

    @Autowired
    private PayoutRepository payoutRepository;

    @Autowired
    private com.kitchen.backend.service.KitchenContextService kitchenContextService;

    @Override
    @Transactional
    public PayoutResponse createPayout(PayoutCreateRequest request) {
        Long kitchenId = kitchenContextService.getCurrentKitchenId();
        LocalDateTime date = parseDateTime(request.getPayoutDate());
        LocalDateTime effectivePayoutDate = date != null ? date : LocalDateTime.now();

        LocalDateTime pFrom = parseStartOfDay(request.getPeriodFrom());
        if (pFrom == null) {
            pFrom = effectivePayoutDate.toLocalDate().atStartOfDay();
        }

        LocalDateTime pTo = parseEndOfDay(request.getPeriodTo());
        if (pTo == null) {
            pTo = effectivePayoutDate.toLocalDate().atTime(23, 59, 59);
        }

        Payout payout = Payout.builder()
                .kitchenId(kitchenId)
                .platform(request.getPlatform().trim())
                .amount(request.getAmount())
                .payoutDate(effectivePayoutDate)
                .periodFrom(pFrom)
                .periodTo(pTo)
                .notes(request.getNotes() != null ? request.getNotes().trim() : null)
                .build();

        Payout saved = payoutRepository.save(payout);
        return mapToPayoutResponse(saved);
    }

    @Override
    @Transactional(readOnly = true)
    public List<PayoutResponse> getAllPayouts(String platform, String fromDate, String toDate) {
        Long kitchenId = kitchenContextService.getCurrentKitchenId();
        List<Payout> payouts;

        boolean hasPlatform = platform != null && !platform.trim().isEmpty() && !platform.equalsIgnoreCase("ALL");
        boolean hasFrom = fromDate != null && !fromDate.trim().isEmpty();
        boolean hasTo = toDate != null && !toDate.trim().isEmpty();

        if ("ALL".equalsIgnoreCase(fromDate)) {
            if (hasPlatform) {
                payouts = payoutRepository.findByKitchenIdAndPlatformIgnoreCaseOrderByPayoutDateDesc(kitchenId, platform.trim());
            } else {
                payouts = payoutRepository.findByKitchenIdOrderByPayoutDateDesc(kitchenId);
            }
        } else if (hasPlatform && (hasFrom || hasTo)) {
            LocalDateTime start = hasFrom ? parseStartOfDay(fromDate) : LocalDateTime.of(2000, 1, 1, 0, 0, 0);
            LocalDateTime end = hasTo ? parseEndOfDay(toDate) : LocalDateTime.now().toLocalDate().atTime(23, 59, 59, 999999999);
            payouts = payoutRepository.findByKitchenIdAndPlatformIgnoreCaseAndPayoutDateBetweenOrderByPayoutDateDesc(kitchenId, platform.trim(), start, end);
        } else if (hasPlatform) {
            payouts = payoutRepository.findByKitchenIdAndPlatformIgnoreCaseOrderByPayoutDateDesc(kitchenId, platform.trim());
        } else if (hasFrom || hasTo) {
            LocalDateTime start = hasFrom ? parseStartOfDay(fromDate) : LocalDateTime.of(2000, 1, 1, 0, 0, 0);
            LocalDateTime end = hasTo ? parseEndOfDay(toDate) : LocalDateTime.now().toLocalDate().atTime(23, 59, 59, 999999999);
            payouts = payoutRepository.findByKitchenIdAndPayoutDateBetweenOrderByPayoutDateDesc(kitchenId, start, end);
        } else {
            payouts = payoutRepository.findByKitchenIdOrderByPayoutDateDesc(kitchenId);
        }

        return payouts.stream()
                .map(this::mapToPayoutResponse)
                .collect(Collectors.toList());
    }

    @Override
    @Transactional(readOnly = true)
    public PayoutResponse getPayoutById(Long id) {
        Payout payout = payoutRepository.findById(id)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Payout not found with ID: " + id));
        return mapToPayoutResponse(payout);
    }

    @Override
    @Transactional
    public PayoutResponse updatePayout(Long id, PayoutCreateRequest request) {
        Payout payout = payoutRepository.findById(id)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Payout not found with ID: " + id));

        payout.setPlatform(request.getPlatform().trim());
        payout.setAmount(request.getAmount());
        if (request.getPayoutDate() != null && !request.getPayoutDate().trim().isEmpty()) {
            LocalDateTime date = parseDateTime(request.getPayoutDate());
            if (date != null) {
                payout.setPayoutDate(date);
            }
        }
        if (request.getPeriodFrom() != null && !request.getPeriodFrom().trim().isEmpty()) {
            LocalDateTime pFrom = parseStartOfDay(request.getPeriodFrom());
            if (pFrom != null) payout.setPeriodFrom(pFrom);
        }
        if (request.getPeriodTo() != null && !request.getPeriodTo().trim().isEmpty()) {
            LocalDateTime pTo = parseEndOfDay(request.getPeriodTo());
            if (pTo != null) payout.setPeriodTo(pTo);
        }
        payout.setNotes(request.getNotes() != null ? request.getNotes().trim() : null);
        payout.setUpdatedAt(LocalDateTime.now());

        Payout updated = payoutRepository.save(payout);
        return mapToPayoutResponse(updated);
    }

    @Override
    @Transactional
    public ApiResponse deletePayout(Long id) {
        Payout payout = payoutRepository.findById(id)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Payout not found with ID: " + id));

        payoutRepository.delete(payout);
        return new ApiResponse(200, "Payout deleted successfully");
    }

    private PayoutResponse mapToPayoutResponse(Payout payout) {
        return PayoutResponse.builder()
                .id(payout.getId())
                .platform(payout.getPlatform())
                .amount(payout.getAmount())
                .payoutDate(payout.getPayoutDate())
                .periodFrom(payout.getPeriodFrom())
                .periodTo(payout.getPeriodTo())
                .notes(payout.getNotes())
                .createdAt(payout.getCreatedAt())
                .updatedAt(payout.getUpdatedAt())
                .build();
    }

    private LocalDateTime parseDateTime(String dateStr) {
        if (dateStr == null || dateStr.trim().isEmpty()) {
            return null;
        }
        String trimmed = dateStr.trim();
        try {
            return LocalDateTime.parse(trimmed);
        } catch (Exception ignored) {}
        try {
            return LocalDateTime.parse(trimmed, DateTimeFormatter.ISO_DATE_TIME);
        } catch (Exception ignored) {}
        try {
            return LocalDate.parse(trimmed).atStartOfDay();
        } catch (Exception ignored) {}
        return null;
    }

    // Parses a date string like "2026-09-01" to the START of that day (00:00:00).
    // Returns null if input is null/blank (caller handles the null case).
    private LocalDateTime parseStartOfDay(String dateStr) {
        if (dateStr == null || dateStr.trim().isEmpty()) {
            return null;
        }
        try {
            return LocalDate.parse(dateStr.trim()).atStartOfDay();
        } catch (Exception e) {
            return null;
        }
    }

    // Parses a date string like "2026-09-01" to NOON of that day (12:00:00).
    // Using noon prevents midnight end-of-day values from shifting into the next day
    // due to timezone offsets (e.g. IST +05:30 vs UTC).
    // Returns null if input is null/blank (caller handles the null case).
    private LocalDateTime parseEndOfDay(String dateStr) {
        if (dateStr == null || dateStr.trim().isEmpty()) {
            return null;
        }
        try {
            return LocalDate.parse(dateStr.trim()).atTime(12, 0, 0);
        } catch (Exception e) {
            return null;
        }
    }
}
