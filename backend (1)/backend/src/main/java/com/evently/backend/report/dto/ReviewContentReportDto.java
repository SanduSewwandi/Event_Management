package com.evently.backend.report.dto;

import com.evently.backend.report.ReportStatus;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;

public record ReviewContentReportDto(
        @NotNull ReportStatus status,
        @NotBlank @Size(max = 500) String notes
) {}
