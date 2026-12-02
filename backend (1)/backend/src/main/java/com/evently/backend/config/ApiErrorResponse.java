package com.evently.backend.config;

import com.fasterxml.jackson.annotation.JsonFormat;
import com.fasterxml.jackson.annotation.JsonInclude;

import java.time.LocalDateTime;
import java.util.Map;

@JsonInclude(JsonInclude.Include.NON_NULL)
public record ApiErrorResponse(
        boolean success,
        int status,
        String message,
        Map<String, String> errors,
        @JsonFormat(pattern = "yyyy-MM-dd'T'HH:mm:ss")
        LocalDateTime timestamp
) {

    public static ApiErrorResponse of(int status, String message) {
        return new ApiErrorResponse(false, status, message, null, LocalDateTime.now());
    }

    public static ApiErrorResponse of(int status, String message, Map<String, String> errors) {
        return new ApiErrorResponse(
                false,
                status,
                message,
                errors != null && !errors.isEmpty() ? errors : null,
                LocalDateTime.now()
        );
    }
}
