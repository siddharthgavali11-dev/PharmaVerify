package com.pharmaverify.controller;

import org.springframework.beans.factory.annotation.Value;
import org.springframework.core.env.Environment;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

import java.net.URI;
import java.net.http.HttpClient;
import java.net.http.HttpRequest;
import java.net.http.HttpResponse;
import java.time.Duration;
import java.time.Instant;
import java.util.Arrays;
import java.util.HashMap;
import java.util.Map;

@RestController
@RequestMapping("/api")
public class HealthController {

    private final Environment environment;

    @Value("${ocr.service.url:http://127.0.0.1:5001}")
    private String ocrServiceUrl;

    public HealthController(Environment environment) {
        this.environment = environment;
    }

    @GetMapping("/health")
    public ResponseEntity<Map<String, Object>> getHealth() {
        Map<String, Object> response = new HashMap<>();
        response.put("status", "UP");
        response.put("service", "PharmaVerify Spring Boot Backend");
        response.put("timestamp", Instant.now().toString());
        response.put("activeProfiles", Arrays.asList(environment.getActiveProfiles()));

        // Check Python OCR service connectivity
        Map<String, Object> ocrStatus = new HashMap<>();
        ocrStatus.put("targetUrl", ocrServiceUrl);
        try {
            HttpClient client = HttpClient.newBuilder().connectTimeout(Duration.ofSeconds(2)).build();
            HttpRequest request = HttpRequest.newBuilder().uri(URI.create(ocrServiceUrl + "/health")).GET().build();
            HttpResponse<String> httpResponse = client.send(request, HttpResponse.BodyHandlers.ofString());
            ocrStatus.put("available", httpResponse.statusCode() == 200);
            ocrStatus.put("statusCode", httpResponse.statusCode());
        } catch (Exception e) {
            ocrStatus.put("available", false);
            ocrStatus.put("error", e.getMessage());
        }
        response.put("ocrService", ocrStatus);

        return ResponseEntity.ok(response);
    }
}
