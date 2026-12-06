package com.evently.backend.admin;

import java.time.LocalDate;

public interface AdminDailyCountProjection {
    LocalDate getDay();
    Long getCount();
}
