package com.pharmaverify.controller;

import com.pharmaverify.dto.OcrExtractionDto;
import com.pharmaverify.dto.VerificationRequest;
import com.pharmaverify.dto.VerificationResponse;
import com.pharmaverify.entity.User;
import com.pharmaverify.repository.UserRepository;
import com.pharmaverify.service.OcrClientService;
import com.pharmaverify.service.VerificationService;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.Authentication;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.multipart.MultipartFile;

import java.io.IOException;
import java.util.Map;
import java.util.Optional;

@RestController
@RequestMapping("/api/verify")
public class VerificationController {

    private final VerificationService verificationService;
    private final OcrClientService ocrClientService;
    private final UserRepository userRepository;

    public VerificationController(VerificationService verificationService,
                                  OcrClientService ocrClientService,
                                  UserRepository userRepository) {
        this.verificationService = verificationService;
        this.ocrClientService = ocrClientService;
        this.userRepository = userRepository;
    }

    private User getAuthenticatedUser(Authentication authentication) {
        if (authentication != null && authentication.isAuthenticated() && !"anonymousUser".equals(authentication.getName())) {
            Optional<User> userOpt = userRepository.findByEmail(authentication.getName());
            return userOpt.orElse(null);
        }
        return null;
    }

    @PostMapping("/batch")
    public ResponseEntity<VerificationResponse> verifyBatch(@RequestBody VerificationRequest request, Authentication authentication) {
        User user = getAuthenticatedUser(authentication);
        VerificationResponse response = verificationService.verifyBatch(
                request.getBatchNumber(),
                request.getMedicineName(),
                user
        );
        return ResponseEntity.ok(response);
    }

    @PostMapping("/ocr-extract")
    public ResponseEntity<OcrExtractionDto> extractOcrOnly(@RequestParam("file") MultipartFile file) throws IOException {
        if (file.isEmpty()) {
            OcrExtractionDto empty = new OcrExtractionDto();
            empty.setRawText("Uploaded file is empty");
            empty.setConfidence(0.0);
            return ResponseEntity.badRequest().body(empty);
        }
        OcrExtractionDto dto = ocrClientService.extractFromImage(file.getBytes(), file.getOriginalFilename());
        return ResponseEntity.ok(dto);
    }

    @PostMapping("/barcode-decode")
    public ResponseEntity<Map<String, Object>> decodeBarcode(@RequestParam("file") MultipartFile file) throws IOException {
        if (file.isEmpty()) {
            return ResponseEntity.badRequest().body(Map.of("found", false, "error", "Uploaded file is empty"));
        }
        Map<String, Object> result = ocrClientService.decodeBarcode(file.getBytes(), file.getOriginalFilename());
        return ResponseEntity.ok(result);
    }

    @PostMapping("/ocr-image")
    public ResponseEntity<VerificationResponse> verifyImage(@RequestParam("file") MultipartFile file, Authentication authentication) throws IOException {
        if (file.isEmpty()) {
            VerificationResponse error = new VerificationResponse();
            error.setHeadline("Empty Image File");
            error.setDetails("Please upload a valid medicine packaging image.");
            error.setWarning("File cannot be empty.");
            return ResponseEntity.badRequest().body(error);
        }

        User user = getAuthenticatedUser(authentication);
        VerificationResponse response = verificationService.verifyFromImage(
                file.getBytes(),
                file.getOriginalFilename(),
                user
        );
        return ResponseEntity.ok(response);
    }

    @PostMapping("/ocr-text")
    public ResponseEntity<VerificationResponse> verifyText(@RequestBody Map<String, String> payload, Authentication authentication) {
        String text = payload.getOrDefault("text", "");
        User user = getAuthenticatedUser(authentication);
        VerificationResponse response = verificationService.verifyFromText(text, user);
        return ResponseEntity.ok(response);
    }
}
