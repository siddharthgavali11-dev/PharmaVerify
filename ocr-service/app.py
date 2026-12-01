"""
PharmaVerify Python OCR Microservice
Runs on Python 3.12 without mandatory external dependencies,
and uses RapidOCR / PyTesseract when available.
"""

import sys
import json
import base64
from http.server import ThreadingHTTPServer, BaseHTTPRequestHandler
from urllib.parse import parse_qs, urlparse
import cgi
import io

from ocr_engine import process_image, extract_pharma_entities, decode_barcode_image

PORT = 5001

class OCRRequestHandler(BaseHTTPRequestHandler):
    def _set_cors_headers(self):
        self.send_header('Access-Control-Allow-Origin', '*')
        self.send_header('Access-Control-Allow-Methods', 'GET, POST, OPTIONS')
        self.send_header('Access-Control-Allow-Headers', 'Content-Type, Authorization')

    def do_OPTIONS(self):
        self.send_response(204)
        self._set_cors_headers()
        self.end_headers()

    def do_GET(self):
        parsed = urlparse(self.path)
        if parsed.path in ('/health', '/', '/api/health'):
            self.send_response(200)
            self.send_header('Content-Type', 'application/json')
            self._set_cors_headers()
            self.end_headers()
            response = {
                "status": "UP",
                "service": "PharmaVerify Python OCR Microservice",
                "version": "1.0.0",
                "port": PORT,
                "python_version": sys.version
            }
            self.wfile.write(json.dumps(response, indent=2).encode('utf-8'))
        else:
            self.send_response(404)
            self._set_cors_headers()
            self.end_headers()
            self.wfile.write(b'{"error": "Endpoint not found"}')

    def do_POST(self):
        parsed = urlparse(self.path)
        if parsed.path in ('/decode-barcode', '/api/ocr/barcode', '/api/barcode/decode'):
            content_type = self.headers.get('Content-Type', '')
            content_length = int(self.headers.get('Content-Length', 0))
            body = self.rfile.read(content_length)
            image_bytes = None
            if 'application/json' in content_type:
                try:
                    payload = json.loads(body.decode('utf-8'))
                    raw_b64 = payload.get('image_base64', '')
                    if ',' in raw_b64: raw_b64 = raw_b64.split(',', 1)[1]
                    image_bytes = base64.b64decode(raw_b64)
                except Exception:
                    pass
            elif 'multipart/form-data' in content_type:
                try:
                    boundary = content_type.split("boundary=")[1].encode()
                    parts = body.split(b"--" + boundary)
                    for part in parts:
                        if b'filename="' in part:
                            header_end = part.find(b"\r\n\r\n")
                            if header_end != -1:
                                image_bytes = part[header_end + 4 :].rstrip(b"\r\n--")
                                break
                except Exception:
                    pass
            else:
                image_bytes = body

            res = decode_barcode_image(image_bytes) if image_bytes else {"found": False, "raw": None, "batch": None}
            self.send_response(200)
            self.send_header('Content-Type', 'application/json')
            self._set_cors_headers()
            self.end_headers()
            self.wfile.write(json.dumps(res, indent=2).encode('utf-8'))
            return

        if parsed.path in ('/extract', '/api/ocr/extract', '/api/extract'):
            content_type = self.headers.get('Content-Type', '')
            content_length = int(self.headers.get('Content-Length', 0))

            body = self.rfile.read(content_length)
            extracted_result = None

            if 'application/json' in content_type:
                try:
                    payload = json.loads(body.decode('utf-8'))
                    if 'image_base64' in payload and payload['image_base64']:
                        raw_b64 = payload['image_base64']
                        if ',' in raw_b64:
                            raw_b64 = raw_b64.split(',', 1)[1]
                        image_bytes = base64.b64decode(raw_b64)
                        extracted_result = process_image(image_bytes, payload.get('filename', 'upload.jpg'))
                    elif 'text' in payload and payload['text']:
                        # Direct text extraction mode for testing
                        extracted_result = extract_pharma_entities(payload['text'])
                        extracted_result["engine_used"] = "direct_text"
                        extracted_result["confidence"] = 1.0
                except Exception as e:
                    self.send_response(400)
                    self._set_cors_headers()
                    self.end_headers()
                    self.wfile.write(json.dumps({"error": f"JSON parse error: {str(e)}"}).encode('utf-8'))
                    return
            elif 'multipart/form-data' in content_type:
                try:
                    # Simple multipart parser
                    boundary = content_type.split("boundary=")[1].encode()
                    parts = body.split(b"--" + boundary)
                    for part in parts:
                        if b'filename="' in part:
                            header_end = part.find(b"\r\n\r\n")
                            if header_end != -1:
                                file_bytes = part[header_end + 4 :].rstrip(b"\r\n--")
                                extracted_result = process_image(file_bytes)
                                break
                except Exception as e:
                    extracted_result = process_image(body)
            else:
                # Raw bytes
                extracted_result = process_image(body)

            if not extracted_result:
                extracted_result = {
                    "raw_text": "",
                    "batch_number": None,
                    "expiry_date": None,
                    "mfg_date": None,
                    "medicine_name": None,
                    "manufacturer": None,
                    "engine_used": "none",
                    "confidence": 0.0
                }

            self.send_response(200)
            self.send_header('Content-Type', 'application/json')
            self._set_cors_headers()
            self.end_headers()
            self.wfile.write(json.dumps(extracted_result, indent=2).encode('utf-8'))
        else:
            self.send_response(404)
            self._set_cors_headers()
            self.end_headers()
            self.wfile.write(b'{"error": "Endpoint not found"}')

def create_server(port=PORT):
    return ThreadingHTTPServer(('127.0.0.1', port), OCRRequestHandler)


def run(port=PORT):
    httpd = create_server(port)
    print(f"PharmaVerify OCR service running on http://127.0.0.1:{port}")
    try:
        httpd.serve_forever()
    except KeyboardInterrupt:
        pass
    finally:
        httpd.server_close()

if __name__ == '__main__':
    port = int(sys.argv[1]) if len(sys.argv) > 1 else PORT
    run(port)
