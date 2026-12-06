package com.evently.backend.admin;

import java.util.List;

public record PlatformInfoDto(
        int maxTicketsPerRegistration,
        List<String> categories
) {}
