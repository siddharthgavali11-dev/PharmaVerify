package com.pharmaverify.service;

import com.fasterxml.jackson.databind.ObjectMapper;
import com.pharmaverify.dto.OcrExtractionDto;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Service;

import java.net.URI;
import java.net.http.HttpClient;
import java.net.http.HttpRequest;
import java.net.http.HttpResponse;
import java.time.Duration;
import java.util.Base64;
import java.util.Map;
import java.util.regex.Matcher;
import java.util.regex.Pattern;

@Service
public class OcrClientService {

    private static final Logger log = LoggerFactory.getLogger(OcrClientService.class);

    @Value("${ocr.service.url:http://127.0.0.1:5001}")
    private String ocrServiceUrl;

    @Value("${ocr.service.timeout-seconds:45}")
    private long ocrTimeoutSeconds;

    private final ObjectMapper objectMapper = new ObjectMapper();
    private final HttpClient httpClient = HttpClient.newBuilder()
            .connectTimeout(Duration.ofSeconds(5))
            .build();

    public OcrExtractionDto extractFromImage(byte[] imageBytes, String filename) {
        try {
            String base64Image = Base64.getEncoder().encodeToString(imageBytes);
            Map<String, String> payload = Map.of(
                    "image_base64", base64Image,
                    "filename", filename != null ? filename : "upload.jpg"
            );
            String jsonBody = objectMapper.writeValueAsString(payload);

            HttpRequest request = HttpRequest.newBuilder()
                    .uri(URI.create(ocrServiceUrl + "/extract"))
                    .timeout(Duration.ofSeconds(ocrTimeoutSeconds))
                    .header("Content-Type", "application/json")
                    .POST(HttpRequest.BodyPublishers.ofString(jsonBody))
                    .build();

            HttpResponse<String> response = httpClient.send(request, HttpResponse.BodyHandlers.ofString());

            if (response.statusCode() == 200) {
                return objectMapper.readValue(response.body(), OcrExtractionDto.class);
            } else {
                log.warn("OCR Microservice returned HTTP {}: {}", response.statusCode(), response.body());
            }
        } catch (Exception e) {
            log.warn("Unable to contact Python OCR service at {}: {}", ocrServiceUrl, e.getMessage());
        }

        return fallbackExtraction(imageBytes);
    }

    public OcrExtractionDto extractFromText(String rawText) {
        try {
            Map<String, String> payload = Map.of("text", rawText);
            String jsonBody = objectMapper.writeValueAsString(payload);

            HttpRequest request = HttpRequest.newBuilder()
                    .uri(URI.create(ocrServiceUrl + "/extract"))
                    .timeout(Duration.ofSeconds(5))
                    .header("Content-Type", "application/json")
                    .POST(HttpRequest.BodyPublishers.ofString(jsonBody))
                    .build();

            HttpResponse<String> response = httpClient.send(request, HttpResponse.BodyHandlers.ofString());
            if (response.statusCode() == 200) {
                return objectMapper.readValue(response.body(), OcrExtractionDto.class);
            }
        } catch (Exception ignored) {}

        // Java-native fallback regex
        OcrExtractionDto dto = new OcrExtractionDto();
        dto.setRawText(rawText);
        dto.setEngineUsed("java_fallback_parser");
        dto.setConfidence(0.50);

        Matcher batchMatcher = Pattern.compile("(?:batch|b\\.?no|lot|b\\/n)\\s*[:.\\-]?\\s*([A-Za-z0-9\\-]+)", Pattern.CASE_INSENSITIVE).matcher(rawText);
        if (batchMatcher.find()) {
            dto.setBatchNumber(batchMatcher.group(1).toUpperCase());
        }

        Matcher expMatcher = Pattern.compile("(?:exp(?:iry)?|use\\s*before)\\s*[:.\\-]?\\s*([0-9]{1,2}[\\/\\-][0-9]{2,4})", Pattern.CASE_INSENSITIVE).matcher(rawText);
        if (expMatcher.find()) {
            dto.setExpiryDate(expMatcher.group(1));
        }

        Matcher mfgMatcher = Pattern.compile("(?:mfg|mfd)\\s*[:.\\-]?\\s*([0-9]{1,2}[\\/\\-][0-9]{2,4})", Pattern.CASE_INSENSITIVE).matcher(rawText);
        if (mfgMatcher.find()) {
            dto.setMfgDate(mfgMatcher.group(1));
        }

        if (Pattern.compile("\\bparacetamol\\b", Pattern.CASE_INSENSITIVE).matcher(rawText).find()) {
            dto.setMedicineName("Paracetamol");
        } else if (Pattern.compile("\\bamoxicillin\\b", Pattern.CASE_INSENSITIVE).matcher(rawText).find()) {
            dto.setMedicineName("Amoxicillin");
        } else if (Pattern.compile("\\bvalsartan\\b", Pattern.CASE_INSENSITIVE).matcher(rawText).find()) {
            dto.setMedicineName("Valsartan");
        } else if (Pattern.compile("\\bmetformin\\b", Pattern.CASE_INSENSITIVE).matcher(rawText).find()) {
            dto.setMedicineName("Metformin");
        }

        if (Pattern.compile("\\bcipla\\b", Pattern.CASE_INSENSITIVE).matcher(rawText).find()) {
            dto.setManufacturer("Cipla");
        } else if (Pattern.compile("\\bsun pharma\\b", Pattern.CASE_INSENSITIVE).matcher(rawText).find()) {
            dto.setManufacturer("Sun Pharma");
        } else if (Pattern.compile("\\bnovartis\\b", Pattern.CASE_INSENSITIVE).matcher(rawText).find()) {
            dto.setManufacturer("Novartis");
        }

        return dto;
    }

    public Map<String, Object> decodeBarcode(byte[] imageBytes, String filename) {
        try {
            String base64Image = Base64.getEncoder().encodeToString(imageBytes);
            Map<String, String> payload = Map.of(
                    "image_base64", base64Image,
                    "filename", filename != null ? filename : "barcode.jpg"
            );
            String jsonBody = objectMapper.writeValueAsString(payload);

            HttpRequest request = HttpRequest.newBuilder()
                    .uri(URI.create(ocrServiceUrl + "/decode-barcode"))
                    .timeout(Duration.ofSeconds(10))
                    .header("Content-Type", "application/json")
                    .POST(HttpRequest.BodyPublishers.ofString(jsonBody))
                    .build();

            HttpResponse<String> response = httpClient.send(request, HttpResponse.BodyHandlers.ofString());
            if (response.statusCode() == 200) {
                return objectMapper.readValue(response.body(), new com.fasterxml.jackson.core.type.TypeReference<Map<String, Object>>() {});
            }
        } catch (Exception e) {
            log.warn("Barcode decoding failed: {}", e.getMessage());
        }
        return Map.of("found", false, "batch", null);
    }

    private OcrExtractionDto fallbackExtraction(byte[] imageBytes) {
        OcrExtractionDto dto = new OcrExtractionDto();
        dto.setRawText("Image received (" + imageBytes.length + " bytes). OCR Microservice unreachable or text not extracted.");
        dto.setEngineUsed("ocr_unavailable_fallback");
        dto.setConfidence(0.0);
        return dto;
    }
}
