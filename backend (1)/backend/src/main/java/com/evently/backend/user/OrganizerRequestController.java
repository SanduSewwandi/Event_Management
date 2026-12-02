package com.evently.backend.user;

import com.evently.backend.user.dto.CreateOrganizerRequestDto;
import com.evently.backend.user.dto.OrganizerRequestResponseDto;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.validation.Valid;
import org.springframework.http.HttpStatus;
import org.springframework.web.bind.annotation.*;

@RestController
@RequestMapping("/api/organizer-requests")
@CrossOrigin(origins = "http://localhost:4200")
public class OrganizerRequestController {

    private final OrganizerRequestService organizerRequestService;
    private final AuthHelper authHelper;

    public OrganizerRequestController(OrganizerRequestService organizerRequestService,
                                      AuthHelper authHelper) {
        this.organizerRequestService = organizerRequestService;
        this.authHelper = authHelper;
    }

    @PostMapping
    @ResponseStatus(HttpStatus.CREATED)
    public OrganizerRequestResponseDto submitRequest(
            HttpServletRequest request,
            @Valid @RequestBody CreateOrganizerRequestDto dto
    ) {
        User user = authHelper.requireUser(request);
        return organizerRequestService.submitRequest(user, dto);
    }

    @GetMapping("/my-status")
    public OrganizerRequestResponseDto getMyStatus(HttpServletRequest request) {
        User user = authHelper.requireUser(request);
        return organizerRequestService.getMyLatestStatus(user);
    }
}
