package com.kitchen.backend.dto;

import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;
import java.time.LocalDateTime;

@Data
@NoArgsConstructor
@AllArgsConstructor
@Builder
public class StaffResponse {
    private Long id;
    private Long kitchenId;
    private String name;
    private String phoneNumber;
    private String dateOfBirth;
    private String gender;
    private String workingTime;
    private Double salary;
    private LocalDateTime createdAt;
    private LocalDateTime updatedAt;
    private Double totalSalaryPaid;
    private LocalDateTime lastPaymentDate;
    private Integer paymentCount;
}
