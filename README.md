# PharmaVerify: Medicine Authenticity & Verification Platform

PharmaVerify is an end-to-end medicine verification platform built to detect expired, recalled, mismatched, and unregistered medicines before distribution or patient intake.

---

## Architecture & Technology Stack

| Layer | Technology | Port | Directory | Status |
| :--- | :--- | :--- | :--- | :--- |
| **Frontend** | Angular 22 (Standalone Signals) | `4200` | [frontend/](file:///C:/Users/Samiksha/PharmaVerify/frontend) | Production Built & Ready |
| **Backend** | Java 17, Spring Boot 3, Maven | `8080` | [backend/](file:///C:/Users/Samiksha/PharmaVerify/backend) | Packaged (`backend-1.0.0-SNAPSHOT.jar`) |
| **OCR Service** | Python 3.12 Microservice | `5001` | [ocr-service/](file:///C:/Users/Samiksha/PharmaVerify/ocr-service) | Verified & Tested |
| **Database** | PostgreSQL 17 / In-memory Dev H2 | `5432` | Binary in `C:\Program Files\PostgreSQL\17` | Cluster initialization pending approval |

---

## Pharmaceutical Verification Matrix

PharmaVerify strictly distinguishes between different risk classifications:

| Status Code | Severity | Description | Clinical Action |
| :--- | :--- | :--- | :--- |
| `GENUINE_VALID` | **Low Risk (Green)** | Batch number registered, medicine name matches, not recalled, and unexpired. | Authorized for dispensing. *(Note: Must visually verify physical tamper-evident seals/holograms).* |
| `EXPIRED` | **High Risk (Orange)** | Registered batch, but expiration date has passed. | Quarantined. Do not dispense or ingest. |
| `RECALLED` | **Critical (Red)** | Registered batch subject to an official regulatory or manufacturer recall notice. | Immediate quarantine and recall notification. |
| `MISMATCH_SUSPECT` | **Critical (Purple)** | Batch exists in registry, but label medicine name does not match (e.g. Paracetamol batch labeled as Cough Syrup). | Confiscate. Strong indicator of counterfeit packaging or swapped blisters. |
| `UNKNOWN_UNREGISTERED` | **High Risk (Slate)** | Batch code does not exist in authorized registry. | Unverified origin. Counterfeit risk. |

> **Important Clinical & Regulatory Disclaimer**: OCR text verification cross-checks packaging against the national or manufacturer repository. It does **not** replace physical examination of anti-counterfeiting features such as tamper-evident blister seals, security micro-threads, and manufacturer holograms.

---

## Seed Records for Demonstration

The backend pre-seeds five diverse regulatory records:

1. **`PARA2026`** (`Paracetamol 500mg`, Apex Pharmaceuticals) &rarr; `GENUINE_VALID` (Exp: 2028-12-31)
2. **`AMX1099`** (`Amoxicillin 250mg`, HealthCorp) &rarr; `EXPIRED` (Exp: 2024-05-15)
3. **`VAL7782`** (`Valsartan 80mg`, GlobalMed) &rarr; `RECALLED` (NDMA trace impurity exceeding allowable limit)
4. **`AZI5501`** (`Azithromycin 500mg`, ZenPharma) &rarr; `GENUINE_VALID` (Exp: 2027-08-30)
5. **`IBU8840`** (`Ibuprofen 400mg`, BioCare) &rarr; `GENUINE_VALID` (Exp: 2026-11-20)
6. *Any unregistered code* (e.g. `FAKE9999`) &rarr; `UNKNOWN_UNREGISTERED`
7. *Any batch claimed with wrong medicine* (e.g. `PARA2026` labeled as `Cough Syrup`) &rarr; `MISMATCH_SUSPECT`

---

## Quick Start & Running the Services

### 1. Start the Python OCR Microservice (Port 5001)
```powershell
cd C:\Users\Samiksha\PharmaVerify\ocr-service
py -3.12 app.py 5001
```
*Health check:* `http://127.0.0.1:5001/health`

### 2. Start the Spring Boot Backend (Port 8080)
```powershell
cd C:\Users\Samiksha\PharmaVerify\backend
java -jar target\backend-1.0.0-SNAPSHOT.jar
```
* The backend boots in `dev` profile by default (using in-memory PostgreSQL-compatible mode with all seed records ready).
* *Health check:* `http://127.0.0.1:8080/api/health`
* *Registered Medicines:* `http://127.0.0.1:8080/api/medicines`

### 3. Start the Angular Frontend (Port 4200)
```powershell
cd C:\Users\Samiksha\PharmaVerify\frontend
npm.cmd start
```
* Open your browser at `http://localhost:4200` to interact with the full dashboard.

---

## PostgreSQL 17 Configuration (Production Profile)

When you are ready to connect to PostgreSQL:
1. Ensure the PostgreSQL cluster is running on port `5432`.
2. Supply credentials via environment variables (never committed to Git):
```powershell
$env:SPRING_PROFILES_ACTIVE = "prod"
$env:SPRING_DATASOURCE_URL = "jdbc:postgresql://localhost:5432/pharma_verify"
$env:SPRING_DATASOURCE_USERNAME = "postgres"
$env:SPRING_DATASOURCE_PASSWORD = "<YOUR_SECURE_PASSWORD>"
java -jar target\backend-1.0.0-SNAPSHOT.jar
```
