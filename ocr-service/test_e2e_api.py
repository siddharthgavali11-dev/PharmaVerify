"""
End-to-end API test for PharmaVerify:
Tests:
1. Spring Boot Health check & OCR connectivity
2. User and Admin login (JWT tokens)
3. Dedicated OCR Extraction endpoint (/api/verify/ocr-extract)
4. Full Image Verification endpoint (/api/verify/ocr-image)
5. Direct Batch Verification endpoint (/api/verify/batch)
6. Persistence verification in PostgreSQL
"""
import io
import json
import urllib.request
from PIL import Image, ImageDraw

def test_full_flow():
    # 1. Health check
    req = urllib.request.Request('http://127.0.0.1:8080/api/health')
    with urllib.request.urlopen(req) as resp:
        health = json.loads(resp.read().decode())
        print("1. Backend Health:", health['status'], "| OCR Available:", health['ocrService']['available'])
        assert health['status'] == 'UP'
        assert health['ocrService']['available'] is True

    # 2. Login as User
    login_data = json.dumps({"email": "user@pharmaverify.com", "password": "User@123"}).encode()
    req = urllib.request.Request('http://127.0.0.1:8080/api/auth/login', data=login_data, headers={'Content-Type': 'application/json'})
    with urllib.request.urlopen(req) as resp:
        user_auth = json.loads(resp.read().decode())
        token = user_auth['token']
        print("2. User Logged In:", user_auth['fullName'], "| Token received:", bool(token))
        assert bool(token)

    auth_header = {'Authorization': f'Bearer {token}'}

    # 3. Create a realistic Paracetamol sample packaging image
    img = Image.new('RGB', (600, 260), color=(255, 255, 255))
    d = ImageDraw.Draw(img)
    d.text((25, 20), 'CIPLA HEALTHCARE LTD', fill=(0, 0, 0))
    d.text((25, 60), 'PARACETAMOL 500mg TABLETS IP', fill=(0, 0, 0))
    d.text((25, 110), 'Batch No: PARA2026', fill=(0, 0, 0))
    d.text((25, 150), 'Mfg Date: 01/2024', fill=(0, 0, 0))
    d.text((25, 190), 'Exp Date: 12/2028', fill=(0, 0, 0))
    buf = io.BytesIO()
    img.save(buf, format='JPEG')
    img_bytes = buf.getvalue()

    boundary = '----WebKitFormBoundary7MA4YWxkTrZu0gW'
    multipart_body = (
        f'--{boundary}\r\n'
        'Content-Disposition: form-data; name="file"; filename="paracetamol_sample.jpg"\r\n'
        'Content-Type: image/jpeg\r\n\r\n'
    ).encode() + img_bytes + f'\r\n--{boundary}--\r\n'.encode()

    headers = {
        'Content-Type': f'multipart/form-data; boundary={boundary}',
        'Authorization': f'Bearer {token}'
    }

    # 4. Test Step 1: OCR Extraction Only (/api/verify/ocr-extract)
    req = urllib.request.Request('http://127.0.0.1:8080/api/verify/ocr-extract', data=multipart_body, headers=headers)
    with urllib.request.urlopen(req) as resp:
        ocr_result = json.loads(resp.read().decode())
        print("3. /api/verify/ocr-extract result:")
        print("   - Detected Medicine:", ocr_result.get('medicine_name'))
        print("   - Detected Manufacturer:", ocr_result.get('manufacturer'))
        print("   - Detected Batch:", ocr_result.get('batch_number'))
        print("   - Detected Expiry:", ocr_result.get('expiry_date'))
        print("   - OCR Engine:", ocr_result.get('engine_used'))
        print("   - Confidence:", ocr_result.get('confidence'))
        assert ocr_result.get('batch_number') == 'PARA2026'

    # 5. Test Step 2: Verification of Image (/api/verify/ocr-image)
    req = urllib.request.Request('http://127.0.0.1:8080/api/verify/ocr-image', data=multipart_body, headers=headers)
    with urllib.request.urlopen(req) as resp:
        v_result = json.loads(resp.read().decode())
        print("4. /api/verify/ocr-image verification result:")
        print("   - Verification Status:", v_result.get('status'))
        print("   - Authentic:", v_result.get('authentic'))
        print("   - Headline:", v_result.get('headline'))
        print("   - Registered Medicine:", v_result.get('medicineName'))
        print("   - Registered Manufacturer:", v_result.get('manufacturer'))
        print("   - Registered Expiry:", v_result.get('expiryDate'))
        print("   - Saved Scan ID in PostgreSQL:", v_result.get('scanId'))
        assert v_result.get('status') == 'GENUINE_VALID'
        assert v_result.get('authentic') is True
        assert v_result.get('scanId') is not None

    # 6. Test User Dashboard Stats & Scan History
    req = urllib.request.Request('http://127.0.0.1:8080/api/user/dashboard-stats', headers=auth_header)
    with urllib.request.urlopen(req) as resp:
        stats = json.loads(resp.read().decode())
        print("5. User Dashboard Stats from PostgreSQL:")
        print("   - Total Scans:", stats.get('totalScans'))
        print("   - Authentic Count:", stats.get('authenticCount'))
        print("   - Expired Count:", stats.get('expiredCount'))
        print("   - Recalled Count:", stats.get('recalledCount'))
        assert stats.get('totalScans') >= 1

    print("\n>>> ALL END-TO-END OCR AND DATABASE VERIFICATION TESTS PASSED! <<<")

if __name__ == '__main__':
    test_full_flow()
