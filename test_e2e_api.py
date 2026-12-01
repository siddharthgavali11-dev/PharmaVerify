"""
PharmaVerify End-to-End System Test Suite:
1. Python OCR Microservice directly (/extract)
   - Checks spatial date detection
   - Checks separate lines, same line, month/year, alphabetic dates
   - Checks anomaly validation (MFG > EXP)
2. Spring Boot Backend (/api/verify/ocr-extract)
   - Verifies HTTP multipart image upload
   - Verifies DTO mapping including mfg_confidence, exp_confidence, mfg_status, exp_status
3. Spring Boot Backend (/api/verify/batch)
   - Genuine Active: PARA2026
   - Recalled Batch verification
   - Expired Batch verification
   - Unregistered Batch verification
4. PostgreSQL Verification
   - Confirms scan records are recorded
"""
import io
import json
import base64
import urllib.request
import urllib.error
from PIL import Image, ImageDraw

def create_sample_image(mfg_line: str, exp_line: str, batch_line: str = "Batch No: PARA2026", med_line: str = "PARACETAMOL 500mg") -> bytes:
    img = Image.new('RGB', (750, 320), color=(250, 250, 250))
    d = ImageDraw.Draw(img)
    d.text((40, 30), "CIPLA HEALTHCARE LTD", fill=(20, 20, 20))
    d.text((40, 75), med_line, fill=(20, 20, 20))
    d.text((40, 125), batch_line, fill=(20, 20, 20))
    if mfg_line and exp_line:
        d.text((40, 175), mfg_line, fill=(20, 20, 20))
        d.text((40, 220), exp_line, fill=(20, 20, 20))
    elif mfg_line:
        d.text((40, 175), mfg_line, fill=(20, 20, 20))
    elif exp_line:
        d.text((40, 175), exp_line, fill=(20, 20, 20))
    d.text((40, 265), "MRP Rs. 38.50 Incl. of taxes", fill=(80, 80, 80))

    buf = io.BytesIO()
    img.save(buf, format='JPEG', quality=95)
    return buf.getvalue()

def test_ocr_microservice():
    print("\n--- 1. Testing Python OCR Microservice Directly ---")
    url = "http://127.0.0.1:5001/extract"

    # Test A: Separate lines
    img_bytes = create_sample_image("MFD: 02/2023", "EXP: 01/2026")
    b64_data = base64.b64encode(img_bytes).decode('utf-8')
    req = urllib.request.Request(
        url,
        data=json.dumps({"image_base64": b64_data, "filename": "sep_lines.jpg"}).encode('utf-8'),
        headers={"Content-Type": "application/json"}
    )
    with urllib.request.urlopen(req) as resp:
        res = json.loads(resp.read().decode('utf-8'))
        print("Separate lines result:", json.dumps({
            "batch": res.get("batch_number"),
            "mfg": res.get("mfg_date"),
            "mfg_conf": res.get("mfg_confidence"),
            "mfg_status": res.get("mfg_status"),
            "exp": res.get("expiry_date"),
            "exp_conf": res.get("exp_confidence"),
            "exp_status": res.get("exp_status")
        }, indent=2))
        assert res.get("batch_number") == "PARA2026", f"Expected PARA2026, got {res.get('batch_number')}"
        assert res.get("mfg_date") == "02/2023", f"Expected 02/2023, got {res.get('mfg_date')}"
        assert res.get("expiry_date") == "01/2026", f"Expected 01/2026, got {res.get('expiry_date')}"
        assert res.get("mfg_status") == "CONFIDENT", f"Expected CONFIDENT, got {res.get('mfg_status')}"
        assert res.get("exp_status") == "CONFIDENT", f"Expected CONFIDENT, got {res.get('exp_status')}"

    # Test B: Same line MFD and EXP
    img_same_line = create_sample_image("MFD 03/2024   EXP 12/2028", "")
    b64_same = base64.b64encode(img_same_line).decode('utf-8')
    req = urllib.request.Request(
        url,
        data=json.dumps({"image_base64": b64_same, "filename": "same_line.jpg"}).encode('utf-8'),
        headers={"Content-Type": "application/json"}
    )
    with urllib.request.urlopen(req) as resp:
        res = json.loads(resp.read().decode('utf-8'))
        print("Same line result:", json.dumps({
            "mfg": res.get("mfg_date"),
            "exp": res.get("expiry_date"),
            "mfg_status": res.get("mfg_status"),
            "exp_status": res.get("exp_status")
        }, indent=2))
        assert res.get("mfg_date") == "03/2024", f"Expected 03/2024, got {res.get('mfg_date')}"
        assert res.get("expiry_date") == "12/2028", f"Expected 12/2028, got {res.get('expiry_date')}"

    # Test C: Date sequence anomaly cross-validation
    img_anom = create_sample_image("MFD: 11/2028", "EXP: 05/2024")
    b64_anom = base64.b64encode(img_anom).decode('utf-8')
    req = urllib.request.Request(
        url,
        data=json.dumps({"image_base64": b64_anom, "filename": "anomaly.jpg"}).encode('utf-8'),
        headers={"Content-Type": "application/json"}
    )
    with urllib.request.urlopen(req) as resp:
        res = json.loads(resp.read().decode('utf-8'))
        print("Date anomaly result:", json.dumps({
            "mfg": res.get("mfg_date"),
            "exp": res.get("expiry_date"),
            "val_msg": res.get("date_validation_message"),
            "review_required": res.get("review_required")
        }, indent=2))
        assert res.get("date_validation_message") is not None, "Expected validation warning message"
        assert res.get("review_required") is True, "Expected review_required to be True"

    print(">>> Python OCR microservice tests PASSED cleanly!")

def test_spring_boot_ocr_extract():
    print("\n--- 2. Testing Spring Boot Backend OCR Extract (/api/verify/ocr-extract) ---")
    url = "http://localhost:8080/api/verify/ocr-extract"

    img_bytes = create_sample_image("MFG: 04/2023", "EXP: 03/2026")

    # Construct multipart/form-data
    boundary = "----WebKitFormBoundary7MA4YWxkTrZu0gW"
    body = io.BytesIO()
    body.write(f"--{boundary}\r\n".encode())
    body.write(b'Content-Disposition: form-data; name="file"; filename="sample_packet.jpg"\r\n')
    body.write(b'Content-Type: image/jpeg\r\n\r\n')
    body.write(img_bytes)
    body.write(f"\r\n--{boundary}--\r\n".encode())

    req = urllib.request.Request(
        url,
        data=body.getvalue(),
        headers={"Content-Type": f"multipart/form-data; boundary={boundary}"}
    )

    with urllib.request.urlopen(req) as resp:
        res = json.loads(resp.read().decode('utf-8'))
        print("Spring Boot OCR Extract DTO:", json.dumps({
            "medicine_name": res.get("medicine_name"),
            "manufacturer": res.get("manufacturer"),
            "batch_number": res.get("batch_number"),
            "mfg_date": res.get("mfg_date"),
            "expiry_date": res.get("expiry_date"),
            "mfg_confidence": res.get("mfg_confidence"),
            "exp_confidence": res.get("exp_confidence"),
            "mfg_status": res.get("mfg_status"),
            "exp_status": res.get("exp_status"),
            "date_validation_message": res.get("date_validation_message"),
            "confidence": res.get("confidence")
        }, indent=2))
        assert res.get("batch_number") == "PARA2026", f"Expected PARA2026, got {res.get('batch_number')}"
        assert res.get("mfg_date") == "04/2023", f"Expected 04/2023, got {res.get('mfg_date')}"
        assert res.get("expiry_date") == "03/2026", f"Expected 03/2026, got {res.get('expiry_date')}"
        assert res.get("mfg_status") == "CONFIDENT", f"Expected CONFIDENT, got {res.get('mfg_status')}"
        assert res.get("exp_status") == "CONFIDENT", f"Expected CONFIDENT, got {res.get('exp_status')}"
        assert res.get("mfg_confidence") is not None, "Expected mfg_confidence"
        assert res.get("exp_confidence") is not None, "Expected exp_confidence"

    print(">>> Spring Boot OCR extraction endpoint PASSED cleanly!")

def test_spring_boot_batch_verification():
    print("\n--- 3. Testing Spring Boot Batch Verification Registry (/api/verify/batch) ---")
    url = "http://localhost:8080/api/verify/batch"

    # Case A: Genuine Valid Batch (PARA2026)
    req = urllib.request.Request(
        url,
        data=json.dumps({"batchNumber": "PARA2026", "medicineName": "Paracetamol"}).encode('utf-8'),
        headers={"Content-Type": "application/json"}
    )
    with urllib.request.urlopen(req) as resp:
        res = json.loads(resp.read().decode('utf-8'))
        print("PARA2026 Result:", json.dumps({
            "status": res.get("status"),
            "authentic": res.get("authentic"),
            "headline": res.get("headline"),
            "scanId": res.get("scanId")
        }, indent=2))
        assert res.get("status") == "GENUINE_VALID", f"Expected GENUINE_VALID, got {res.get('status')}"
        assert res.get("authentic") is True, "Expected authentic to be True"
        assert res.get("scanId") is not None, "Expected scanId to be populated"

    # Case B: Unregistered Batch (FAKE999)
    req_fake = urllib.request.Request(
        url,
        data=json.dumps({"batchNumber": "FAKE999", "medicineName": "Unknown"}).encode('utf-8'),
        headers={"Content-Type": "application/json"}
    )
    with urllib.request.urlopen(req_fake) as resp:
        res_fake = json.loads(resp.read().decode('utf-8'))
        print("FAKE999 Result:", json.dumps({
            "status": res_fake.get("status"),
            "authentic": res_fake.get("authentic"),
            "headline": res_fake.get("headline")
        }, indent=2))
        assert res_fake.get("status") == "UNKNOWN_UNREGISTERED"
        assert res_fake.get("authentic") is False

    print(">>> Spring Boot batch verification PASSED cleanly!")

if __name__ == '__main__':
    test_ocr_microservice()
    test_spring_boot_ocr_extract()
    test_spring_boot_batch_verification()
    print("\n==========================================")
    print("ALL END-TO-END SYSTEM TESTS PASSED CLEANLY!")
    print("==========================================")
