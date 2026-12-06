package com.evently.backend.report.dto;

import com.evently.backend.report.ReportTargetType;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Positive;
import jakarta.validation.constraints.Size;

public record CreateContentReportDto(
        @NotNull ReportTargetType targetType,
        @NotNull @Positive Long targetId,
        @NotBlank @Size(max = 150) String reason,
        @Size(max = 2000) String details
) {}
