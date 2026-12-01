import urllib.request
import json
import io
import uuid
import sys
from PIL import Image, ImageDraw

def test_ocr_and_barcode():
    print("=== Testing Spring Boot OCR Extract Endpoint ===")
    img = Image.new('RGB', (700, 350), color=(255, 255, 255))
    d = ImageDraw.Draw(img)
    d.text((40, 30), 'Paracetamol Tablets IP 500mg', fill=(0, 0, 0))
    d.text((40, 80), 'Mfg Date: 03/2024', fill=(0, 0, 0))
    d.text((40, 130), 'Exp Date: 12/2028', fill=(0, 0, 0))
    d.text((40, 180), 'Batch No: PARA101', fill=(0, 0, 0))
    d.text((40, 230), 'Manufactured by Apex Pharma Ltd', fill=(0, 0, 0))

    buf = io.BytesIO()
    img.save(buf, format='PNG')
    img_bytes = buf.getvalue()

    boundary = uuid.uuid4().hex
    body = (
        f"--{boundary}\r\n"
        f"Content-Disposition: form-data; name=\"file\"; filename=\"sample.png\"\r\n"
        f"Content-Type: image/png\r\n\r\n"
    ).encode('utf-8') + img_bytes + f"\r\n--{boundary}--\r\n".encode('utf-8')

    req = urllib.request.Request(
        'http://localhost:8080/api/verify/ocr-extract',
        data=body,
        headers={'Content-Type': f"multipart/form-data; boundary={boundary}"}
    )

    with urllib.request.urlopen(req) as resp:
        ocr_result = json.loads(resp.read().decode())
        print(f"OCR Status: {resp.status}")
        print("OCR Extracted Fields:", json.dumps(ocr_result, indent=2))

    print("\n=== Testing Barcode Decode Endpoint ===")
    req_barcode = urllib.request.Request(
        'http://localhost:8080/api/verify/barcode-decode',
        data=body,
        headers={'Content-Type': f"multipart/form-data; boundary={boundary}"}
    )
    with urllib.request.urlopen(req_barcode) as resp:
        barcode_result = json.loads(resp.read().decode())
        print(f"Barcode Status: {resp.status}")
        print("Barcode Decoded:", json.dumps(barcode_result, indent=2))

    print("\n=== Testing Batch Verification ===")
    batch_req_data = json.dumps({
        "batchNumber": "PARA101",
        "medicineName": "Paracetamol Tablets IP 500mg"
    }).encode('utf-8')
    req_batch = urllib.request.Request(
        'http://localhost:8080/api/verify/batch',
        data=batch_req_data,
        headers={'Content-Type': 'application/json'}
    )
    with urllib.request.urlopen(req_batch) as resp:
        verify_result = json.loads(resp.read().decode())
        print(f"Batch Verify Status: {resp.status}")
        print("Verification Result:", json.dumps(verify_result, indent=2))

if __name__ == '__main__':
    test_ocr_and_barcode()
