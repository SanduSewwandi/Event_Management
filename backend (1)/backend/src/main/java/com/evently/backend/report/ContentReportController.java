package com.evently.backend.report;

import com.evently.backend.report.dto.ContentReportResponseDto;
import com.evently.backend.report.dto.CreateContentReportDto;
import com.evently.backend.user.AuthHelper;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.validation.Valid;
import org.springframework.http.HttpStatus;
import org.springframework.web.bind.annotation.*;

@RestController
@RequestMapping("/api/reports")
@CrossOrigin(origins = "http://localhost:4200")
public class ContentReportController {
    private final ContentReportService reportService;
    private final AuthHelper authHelper;

    public ContentReportController(ContentReportService reportService, AuthHelper authHelper) {
        this.reportService = reportService;
        this.authHelper = authHelper;
    }

    @PostMapping
    @ResponseStatus(HttpStatus.CREATED)
    public ContentReportResponseDto create(
            HttpServletRequest request,
            @Valid @RequestBody CreateContentReportDto dto
    ) {
        return reportService.create(authHelper.requireUser(request), dto);
    }
}
