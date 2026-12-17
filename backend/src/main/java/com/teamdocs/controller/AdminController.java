package com.teamdocs.controller;

import java.util.List;
import java.util.Map;

import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/api/admin")
public class AdminController {

    private final JdbcTemplate jdbc;

    public AdminController(JdbcTemplate jdbc) {
        this.jdbc = jdbc;
    }

    @GetMapping("/stats")
    public Map<String, Object> stats() {
        Integer totalDocuments = jdbc.queryForObject("SELECT COUNT(*) FROM documents", Integer.class);
        Integer totalChunks = jdbc.queryForObject(
                "SELECT COALESCE(SUM(chunk_count), 0) FROM documents", Integer.class);
        Integer totalQuestions = jdbc.queryForObject("SELECT COUNT(*) FROM chat_logs", Integer.class);
        Long avgLatencyMs = jdbc.queryForObject(
                "SELECT COALESCE(ROUND(AVG(latency_ms)), 0) FROM chat_logs", Long.class);

        List<Map<String, Object>> recentQuestions = jdbc.queryForList(
                """
                        SELECT id, user_email, question, citation_count, latency_ms, created_at
                        FROM chat_logs
                        ORDER BY created_at DESC
                        LIMIT 10
                        """);

        return Map.of(
                "totalDocuments", totalDocuments != null ? totalDocuments : 0,
                "totalChunks", totalChunks != null ? totalChunks : 0,
                "totalQuestions", totalQuestions != null ? totalQuestions : 0,
                "avgLatencyMs", avgLatencyMs != null ? avgLatencyMs : 0L,
                "recentQuestions", recentQuestions);
    }
}