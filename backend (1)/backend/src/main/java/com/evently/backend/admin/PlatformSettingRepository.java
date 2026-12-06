package com.evently.backend.admin;

import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Modifying;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;
import org.springframework.transaction.annotation.Transactional;

public interface PlatformSettingRepository extends JpaRepository<PlatformSetting, String> {

    @Modifying
    @Transactional
    @Query(value = """
            INSERT INTO platform_settings (setting_key, setting_value)
            VALUES (:settingKey, 'consumed')
            ON CONFLICT (setting_key) DO NOTHING
            """, nativeQuery = true)
    int claimOneTimeReset(@Param("settingKey") String settingKey);
}
