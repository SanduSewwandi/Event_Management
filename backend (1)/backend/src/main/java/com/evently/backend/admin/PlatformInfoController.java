package com.evently.backend.admin;

import org.springframework.web.bind.annotation.CrossOrigin;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

import java.util.List;

@RestController
@RequestMapping("/api")
@CrossOrigin(origins = "http://localhost:4200")
public class PlatformInfoController {
    private final PlatformSettingsService settingsService;

    public PlatformInfoController(PlatformSettingsService settingsService) {
        this.settingsService = settingsService;
    }

    @GetMapping("/platform-info")
    public PlatformInfoDto getPlatformInfo() {
        return settingsService.getPublicInfo();
    }

    @GetMapping("/announcements")
    public List<PublicAnnouncementDto> getActiveAnnouncements() {
        return settingsService.getActiveAnnouncements();
    }
}
