package com.teamdocs.controller;

import java.util.List;
import java.util.Map;

import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.security.core.Authentication;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

import com.teamdocs.security.JwtService;

@RestController
@RequestMapping("/api/auth")
public class AuthController {

    private final JdbcTemplate jdbc;
    private final PasswordEncoder encoder;
    private final JwtService jwtService;

    public AuthController(JdbcTemplate jdbc, PasswordEncoder encoder, JwtService jwtService) {
        this.jdbc = jdbc;
        this.encoder = encoder;
        this.jwtService = jwtService;
    }

    public record LoginRequest(String email, String password) {
    }

    public record RegisterRequest(String email, String password, String fullName) {
    }

    @PostMapping("/login")
    public ResponseEntity<Map<String, Object>> login(@RequestBody LoginRequest req) {
        if (req == null || req.email() == null || req.password() == null) {
            return ResponseEntity.badRequest().body(Map.of("error", "Email and password are required"));
        }
        String email = req.email().trim().toLowerCase();

        List<Map<String, Object>> rows = jdbc.queryForList(
                "SELECT email, password_hash, full_name, role FROM users WHERE email = ? LIMIT 1",
                email);

        if (rows.isEmpty()) {
            return ResponseEntity.status(HttpStatus.UNAUTHORIZED)
                    .body(Map.of("error", "Invalid email or password"));
        }

        Map<String, Object> user = rows.get(0);
        String hash = String.valueOf(user.get("password_hash"));
        if (!encoder.matches(req.password(), hash)) {
            return ResponseEntity.status(HttpStatus.UNAUTHORIZED)
                    .body(Map.of("error", "Invalid email or password"));
        }

        String role = String.valueOf(user.get("role"));
        String fullName = String.valueOf(user.get("full_name"));
        String token = jwtService.generateToken(email, role);

        return ResponseEntity.ok(Map.of(
                "token", token,
                "email", email,
                "fullName", fullName,
                "role", role));
    }

    @PostMapping("/register")
    public ResponseEntity<Map<String, Object>> register(@RequestBody RegisterRequest req) {
        if (req == null || req.email() == null || req.password() == null || req.fullName() == null
                || req.email().isBlank() || req.password().length() < 6 || req.fullName().isBlank()) {
            return ResponseEntity.badRequest()
                    .body(Map.of("error", "Valid email, fullName, and password (min 6 chars) are required"));
        }
        String email = req.email().trim().toLowerCase();

        Integer exists = jdbc.queryForObject(
                "SELECT COUNT(*) FROM users WHERE email = ?", Integer.class, email);
        if (exists != null && exists > 0) {
            return ResponseEntity.status(HttpStatus.CONFLICT)
                    .body(Map.of("error", "Email is already registered"));
        }

        jdbc.update(
                "INSERT INTO users (email, password_hash, full_name, role) VALUES (?, ?, ?, 'MEMBER')",
                email, encoder.encode(req.password()), req.fullName().trim());

        String token = jwtService.generateToken(email, "MEMBER");
        return ResponseEntity.status(HttpStatus.CREATED).body(Map.of(
                "token", token,
                "email", email,
                "fullName", req.fullName().trim(),
                "role", "MEMBER"));
    }

    @GetMapping("/me")
    public ResponseEntity<Map<String, Object>> me(Authentication auth) {
        if (auth == null) {
            return ResponseEntity.status(HttpStatus.UNAUTHORIZED).build();
        }
        String role = auth.getAuthorities().stream()
                .map(a -> a.getAuthority().replace("ROLE_", ""))
                .findFirst()
                .orElse("MEMBER");
        return ResponseEntity.ok(Map.of("email", auth.getName(), "role", role));
    }
}