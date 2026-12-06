package com.evently.backend.admin;

import com.evently.backend.event.EventCategory;
import com.evently.backend.user.User;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;

import java.util.Arrays;
import java.util.List;
import java.util.Locale;
import java.util.Set;

@Service
public class PlatformSettingsService {
    private static final String MAX_TICKETS_KEY = "registration.max-tickets";
    private final PlatformSettingRepository settingRepository;
    private final PlatformAnnouncementRepository announcementRepository;
    private final AdminAuditService auditService;

    public PlatformSettingsService(
            PlatformSettingRepository settingRepository,
            PlatformAnnouncementRepository announcementRepository,
            AdminAuditService auditService
    ) {
        this.settingRepository = settingRepository;
        this.announcementRepository = announcementRepository;
        this.auditService = auditService;
    }

    @Transactional(readOnly = true)
    public int getMaxTicketsPerRegistration() {
        return settingRepository.findById(MAX_TICKETS_KEY)
                .map(setting -> parseTicketLimit(setting.getSettingValue()))
                .orElse(5);
    }

    @Transactional(readOnly = true)
    public Set<EventCategory> getEnabledCategories() {
        var settings = settingRepository.findAll().stream()
                .collect(java.util.stream.Collectors.toMap(
                        PlatformSetting::getSettingKey,
                        PlatformSetting::getSettingValue
                ));
        return Arrays.stream(EventCategory.values())
                .filter(category -> parseEnabled(settings.getOrDefault(categoryKey(category), "true")))
                .collect(java.util.stream.Collectors.toUnmodifiableSet());
    }

    @Transactional(readOnly = true)
    public PlatformSettingsDto getSettings() {
        Set<EventCategory> enabled = getEnabledCategories();
        List<PlatformSettingsDto.CategorySetting> categories = Arrays.stream(EventCategory.values())
                .map(category -> new PlatformSettingsDto.CategorySetting(
                        category.name(), enabled.contains(category)
                ))
                .toList();
        return new PlatformSettingsDto(
                getMaxTicketsPerRegistration(),
                categories,
                announcementRepository.findAllByOrderByCreatedAtDesc().stream()
                        .map(PlatformSettingsDto.Announcement::fromEntity)
                        .toList()
        );
    }

    @Transactional(readOnly = true)
    public PlatformInfoDto getPublicInfo() {
        return new PlatformInfoDto(
                getMaxTicketsPerRegistration(),
                getEnabledCategories().stream().map(Enum::name).sorted().toList()
        );
    }

    @Transactional(readOnly = true)
    public List<PublicAnnouncementDto> getActiveAnnouncements() {
        return announcementRepository.findByEnabledTrueOrderByCreatedAtDesc().stream()
                .map(PublicAnnouncementDto::fromEntity)
                .toList();
    }

    @Transactional
    public PlatformSettingsDto updateTicketLimit(User admin, int maximum) {
        if (maximum < 1 || maximum > 50) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Ticket limit must be between 1 and 50.");
        }
        settingRepository.save(new PlatformSetting(MAX_TICKETS_KEY, Integer.toString(maximum)));
        auditService.record(admin, "PLATFORM_RULE_UPDATED", "SETTING", null,
                "Maximum tickets per registration set to " + maximum, null);
        return getSettings();
    }

    @Transactional
    public PlatformSettingsDto updateCategory(User admin, String categoryName, boolean enabled) {
        EventCategory category;
        try {
            category = EventCategory.valueOf(categoryName.toUpperCase(Locale.ROOT));
        } catch (IllegalArgumentException ex) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Unknown event category.");
        }
        settingRepository.save(new PlatformSetting(categoryKey(category), Boolean.toString(enabled)));
        auditService.record(admin, "EVENT_CATEGORY_UPDATED", "CATEGORY", null,
                "Event category " + category.name() + " " + (enabled ? "enabled" : "disabled"), null);
        return getSettings();
    }

    @Transactional
    public PlatformSettingsDto createAnnouncement(User admin, String message, boolean enabled) {
        PlatformAnnouncement saved = announcementRepository.save(
                new PlatformAnnouncement(message.trim(), enabled, admin)
        );
        auditService.record(admin, "ANNOUNCEMENT_CREATED", "ANNOUNCEMENT", saved.getId(),
                "Platform announcement created", null);
        return getSettings();
    }

    @Transactional
    public PlatformSettingsDto updateAnnouncement(
            User admin,
            Long id,
            String message,
            boolean enabled
    ) {
        PlatformAnnouncement announcement = announcementRepository.findById(id)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Announcement not found."));
        announcement.update(message.trim(), enabled);
        auditService.record(admin, "ANNOUNCEMENT_UPDATED", "ANNOUNCEMENT", id,
                "Platform announcement updated", null);
        return getSettings();
    }

    private int parseTicketLimit(String value) {
        try {
            int parsed = Integer.parseInt(value);
            if (parsed < 1 || parsed > 50) {
                throw new IllegalStateException("Persisted ticket limit is outside the supported range.");
            }
            return parsed;
        } catch (NumberFormatException ex) {
            throw new IllegalStateException("Persisted ticket limit is not a valid number.", ex);
        }
    }

    private boolean parseEnabled(String value) {
        if ("true".equalsIgnoreCase(value)) return true;
        if ("false".equalsIgnoreCase(value)) return false;
        throw new IllegalStateException("Persisted event category setting is invalid.");
    }

    private String categoryKey(EventCategory category) {
        return "event-category." + category.name().toLowerCase(Locale.ROOT);
    }
}
