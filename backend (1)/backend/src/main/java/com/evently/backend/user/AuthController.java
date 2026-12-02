package com.evently.backend.user;

import com.evently.backend.user.dto.AuthResponse;
import com.evently.backend.user.dto.LoginRequest;
import com.evently.backend.user.dto.RegisterRequest;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.validation.Valid;
import org.springframework.http.HttpStatus;
import org.springframework.web.bind.annotation.*;

@RestController
@RequestMapping("/api/auth")
@CrossOrigin(origins = "http://localhost:4200")
public class AuthController {

    private final AuthService authService;
    private final AuthHelper authHelper;

    public AuthController(AuthService authService, AuthHelper authHelper) {
        this.authService = authService;
        this.authHelper = authHelper;
    }

    @PostMapping("/login")
    public AuthResponse login(@Valid @RequestBody LoginRequest request) {
        return authService.login(request);
    }

    @PostMapping("/register")
    @ResponseStatus(HttpStatus.CREATED)
    public AuthResponse register(@Valid @RequestBody RegisterRequest request) {
        return authService.register(request);
    }

    @GetMapping("/me")
    public AuthResponse getCurrentUser(HttpServletRequest request) {
        User user = authHelper.requireUser(request);
        String token = authHelper.extractToken(request);
        return authService.getCurrentUser(user, token);
    }

    @PostMapping("/logout")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    public void logout(HttpServletRequest request) {
        String token = authHelper.extractToken(request);
        authService.logout(token);
    }
}
