# PharmaVerify: Medicine Authenticity & Verification Platform

PharmaVerify is an end-to-end medicine verification platform built to detect expired, recalled, mismatched, and unregistered medicines before distribution or patient intake.

---

## Architecture & Technology Stack

| Layer | Technology | Port | Directory | Notes |
| :--- | :--- | :--- | :--- | :--- |
| **Frontend** | Angular (Standalone Signals) | `4200` | [frontend/](frontend) | Run with `npm start` |
| **Backend** | Java 17, Spring Boot 3.3, Maven | `8080` | [backend/](backend) | Run with `mvn spring-boot:run` |
| **OCR Service** | Python 3.12 microservice | `5001` | [ocr-service/](ocr-service) | Optional for sign-up and login |
| **Database** | In-memory H2 (dev) / PostgreSQL 17 (prod) | `5432` (prod) | n/a | Dev mode needs no setup |

---

## Pharmaceutical Verification Matrix

| Status Code | Severity | Description | Clinical Action |
| :--- | :--- | :--- | :--- |
| `GENUINE_VALID` | **Low Risk (Green)** | Batch number registered, medicine name matches, not recalled, and unexpired. | Authorized for dispensing. *(Must still visually verify tamper-evident seals/holograms.)* |
| `EXPIRED` | **High Risk (Orange)** | Registered batch, but expiration date has passed. | Quarantine. Do not dispense or ingest. |
| `RECALLED` | **Critical (Red)** | Registered batch subject to an official regulatory or manufacturer recall notice. | Immediate quarantine and recall notification. |
| `MISMATCH_SUSPECT` | **Critical (Purple)** | Batch exists in registry, but the label medicine name does not match. | Confiscate. Strong indicator of counterfeit packaging. |
| `UNKNOWN_UNREGISTERED` | **High Risk (Slate)** | Batch code does not exist in the authorized registry. | Unverified origin. Counterfeit risk. |

> **Disclaimer**: OCR text verification cross-checks packaging against the registry. It does **not** replace physical examination of anti-counterfeiting features such as tamper-evident seals, security threads, and holograms.

---

## Demo Data (dev profile)

On startup in `dev` mode the backend seeds these batches, plus the official CDSCO datasets from `backend/src/main/resources/data/`:

| Batch | Medicine | Manufacturer | Result |
| :--- | :--- | :--- | :--- |
| `PARA2026` | Paracetamol 500mg | Apex Pharmaceuticals | `GENUINE_VALID` (exp. 2028-12-31) |
| `AMX1099` | Amoxicillin 250mg | HealthCorp Laboratories | `EXPIRED` (exp. 2024-05-15) |
| `VAL7782` | Valsartan 80mg | GlobalMed Healthcare | `RECALLED` (NDMA impurity) |
| `MET5512` | Metformin 500mg | BioCare Pharmaceuticals | `GENUINE_VALID` (exp. 2027-08-01) |
| `IBU8840` | Ibuprofen 400mg | BioCare Pharmaceuticals | `EXPIRED` (expired 2026-11-20) |

* Any unregistered code (e.g. `FAKE9999`) gives `UNKNOWN_UNREGISTERED`.
* A registered batch with the wrong medicine name (e.g. `PARA2026` labeled "Cough Syrup") gives `MISMATCH_SUSPECT`.

**Demo logins**

| Role | Email | Password |
| :--- | :--- | :--- |
| Admin | `admin@pharmaverify.com` | `Admin@123` |
| User | `user@pharmaverify.com` | `User@123` |

> These accounts are created only in the `dev` profile. Do not use them in production.

---

## Prerequisites

* **JDK 17+**: `winget install EclipseAdoptium.Temurin.17.JDK`
* **Maven 3.9+**: download the binary zip from https://maven.apache.org/download.cgi, unzip it (for example to `C:\tools`), and add its `bin` folder to your `PATH`
* **Node.js (LTS)**: `winget install OpenJS.NodeJS.LTS`
* **Python 3.12** (only for the OCR service)

Make sure `JAVA_HOME` points to your JDK folder, then check:

```powershell
java -version
mvn -version
node -v
```

---

## Quick Start

Run each service in its own terminal, starting from the project root.

### 1. Backend (port 8080)

```powershell
cd backend
mvn spring-boot:run
```

* Runs in the `dev` profile by default (in-memory H2 database, seeded demo data).
* Wait for the `Started PharmaVerifyApplication` log line.
* Health check: http://localhost:8080/api/health
* Medicines: http://localhost:8080/api/medicines
* **Data resets every time the backend restarts.** Register again or use the demo logins.

### 2. Frontend (port 4200)

```powershell
cd frontend
npm install
npm start
```

Open http://localhost:4200.

If you see a login or sign-up problem after restarting the backend, clear the old session: press F12, go to Application, Local Storage, and delete `pharma_user_session`.

### 3. OCR service (port 5001, optional)

```powershell
cd ocr-service
py -3.12 app.py 5001
```

Health check: http://127.0.0.1:5001/health

Optional OCR engines (`pip install -r requirements.txt`) improve accuracy but are not required to start.

---

## Production Profile (PostgreSQL 17)

1. Create a database named `pharma_verify` and make sure PostgreSQL is running on port `5432`.
2. Set credentials through environment variables (never commit them):

```powershell
$env:SPRING_PROFILES_ACTIVE = "prod"
$env:SPRING_DATASOURCE_URL = "jdbc:postgresql://localhost:5432/pharma_verify"
$env:SPRING_DATASOURCE_USERNAME = "postgres"
$env:SPRING_DATASOURCE_PASSWORD = "<YOUR_SECURE_PASSWORD>"
$env:JWT_SECRET = "<LONG_RANDOM_STRING_AT_LEAST_32_CHARS>"
cd backend
mvn spring-boot:run
```

The `prod` profile uses `ddl-auto=validate`, so the tables must already exist. For the first run on an empty database, set `spring.jpa.hibernate.ddl-auto=update` in `application-prod.properties`, then switch back to `validate`.

---

## Troubleshooting

| Problem | Fix |
| :--- | :--- |
| `mvn` is not recognized | Add Maven's `bin` folder to `PATH`, then open a new terminal |
| `JAVA_HOME is not defined correctly` | Point `JAVA_HOME` at the real JDK folder under `C:\Program Files\Eclipse Adoptium\`, then open a new terminal |
| Sign-up shows "Cannot reach the server" | The backend isn't running; start it and check `/api/health` |
| Sign-up fails after a backend restart | Delete `pharma_user_session` from the browser's Local Storage |
| Backend can't connect to PostgreSQL | You are on the `prod` profile; use `dev` or configure the database |

---

## Project Structure
PharmaVerify/
├── backend/       Spring Boot REST API, JWT security, verification logic
├── frontend/      Angular single-page application
├── ocr-service/   Python OCR microservice
└── data/          Source CSV datasets
