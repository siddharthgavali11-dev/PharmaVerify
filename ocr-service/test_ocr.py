"""
PharmaVerify OCR Date & Entity Comprehensive Test Suite
Tests:
1. Separate lines: MFG and EXP on separate lines
2. Same line: MFG and EXP on the same line
3. Month/year only dates (10/2026, 10-2026, 10.2026, 2026-10) without inventing a day
4. Alphabetic month formats (OCT 2026, OCT-2026, 15/10/2026, 15-OCT-2026)
5. Blurry / faint low-contrast packaging simulation
6. Noise resistance: Unrelated dates, prices (MRP Rs. 35.00), and license numbers (Mfg Lic: 28/2012)
7. Cross-validation: MFG > EXP anomaly detection
8. Diverse label vocabulary: MFD, DOM, PKD, USE BEFORE, BEST BEFORE, EXPIRY DATE
"""
import io
import threading
import time
import unittest
import urllib.request
from unittest.mock import patch
from PIL import Image, ImageDraw, ImageFilter
import ocr_engine
from ocr_engine import extract_pharma_entities, process_image, parse_date_candidates, normalize_date

class TestOcrDateAndEntityExtraction(unittest.TestCase):

    # 1. MFG and EXP on Separate Lines
    def test_mfg_exp_separate_lines(self):
        text = """
        CIPLA HEALTHCARE LTD
        PARACETAMOL 500mg TABLETS
        Batch No: PARA2026
        Mfg Date: 03/2023
        Exp Date: 02/2026
        MRP Rs. 42.50
        """
        res = extract_pharma_entities(text)
        self.assertEqual(res["medicine_name"], "Paracetamol")
        self.assertEqual(res["batch_number"], "PARA2026")
        self.assertEqual(res["mfg_date"], "03/2023")
        self.assertEqual(res["expiry_date"], "02/2026")
        self.assertEqual(res["mfg_status"], "CONFIDENT")
        self.assertEqual(res["exp_status"], "CONFIDENT")
        self.assertGreaterEqual(res["mfg_confidence"], 0.70)
        self.assertGreaterEqual(res["exp_confidence"], 0.70)
        self.assertIsNone(res["date_validation_message"])

    # 2. MFG and EXP on Same Line
    def test_mfg_exp_same_line(self):
        text = """
        SUN PHARMA LABORATORIES
        AMOXICILLIN 250mg CAPSULES
        B.NO: AMX1099
        MFD 01/2024   EXP 12/2028
        """
        res = extract_pharma_entities(text)
        self.assertEqual(res["medicine_name"], "Amoxicillin")
        self.assertEqual(res["batch_number"], "AMX1099")
        self.assertEqual(res["mfg_date"], "01/2024")
        self.assertEqual(res["expiry_date"], "12/2028")
        self.assertEqual(res["mfg_status"], "CONFIDENT")
        self.assertEqual(res["exp_status"], "CONFIDENT")

    # 3. Month/Year Only Formats (No day invented)
    def test_month_year_only_formats(self):
        # Slash format
        cands1 = parse_date_candidates("EXP 10/2026")
        self.assertEqual(len(cands1), 1)
        self.assertEqual(cands1[0]["normalized"], "10/2026")
        self.assertFalse(cands1[0]["has_day"])

        # Hyphen format
        cands2 = parse_date_candidates("MFG 10-2024")
        self.assertEqual(len(cands2), 1)
        self.assertEqual(cands2[0]["normalized"], "10/2024")
        self.assertFalse(cands2[0]["has_day"])

        # Dot format
        cands3 = parse_date_candidates("EXP 10.2026")
        self.assertEqual(len(cands3), 1)
        self.assertEqual(cands3[0]["normalized"], "10/2026")
        self.assertFalse(cands3[0]["has_day"])

        # ISO year-month format
        cands4 = parse_date_candidates("USE BY 2027-08")
        self.assertEqual(len(cands4), 1)
        self.assertEqual(cands4[0]["normalized"], "08/2027")
        self.assertFalse(cands4[0]["has_day"])

        # 2-digit year format
        cands5 = parse_date_candidates("EXP: 06/27")
        self.assertEqual(len(cands5), 1)
        self.assertEqual(cands5[0]["normalized"], "06/2027")

    # 4. Alphabetic Month Formats
    def test_alphabetic_month_formats(self):
        cands1 = parse_date_candidates("EXP: OCT 2026")
        self.assertEqual(cands1[0]["normalized"], "10/2026")

        cands2 = parse_date_candidates("MFD: OCT-2024")
        self.assertEqual(cands2[0]["normalized"], "10/2024")

        cands3 = parse_date_candidates("BEST BEFORE AUG 2027")
        self.assertEqual(cands3[0]["normalized"], "08/2027")

        cands4 = parse_date_candidates("EXP 15-OCT-2026")
        self.assertEqual(cands4[0]["normalized"], "15/10/2026")
        self.assertTrue(cands4[0]["has_day"])

        cands5 = parse_date_candidates("MFG 15/10/2024")
        self.assertEqual(cands5[0]["normalized"], "15/10/2024")
        self.assertTrue(cands5[0]["has_day"])

    # 5. Diverse Label Vocabulary
    def test_diverse_label_vocabulary(self):
        text_dom_usebefore = """
        METFORMIN 500mg
        Lot: MET2025
        DOM: 04/2023
        USE BEFORE: 03/2026
        """
        res1 = extract_pharma_entities(text_dom_usebefore)
        self.assertEqual(res1["batch_number"], "MET2025")
        self.assertEqual(res1["mfg_date"], "04/2023")
        self.assertEqual(res1["expiry_date"], "03/2026")

        text_pkd_bestbefore = """
        VALSARTAN 80mg
        Batch: VALS881
        PKD: 02/2024
        BEST BEFORE: 01/2027
        """
        res2 = extract_pharma_entities(text_pkd_bestbefore)
        self.assertEqual(res2["batch_number"], "VALS881")
        self.assertEqual(res2["mfg_date"], "02/2024")
        self.assertEqual(res2["expiry_date"], "01/2027")

        text_dom_useby = """
        PARACETAMOL 650mg
        B.No: PARA990
        DATE OF MANUFACTURE: 05/2023
        USE BY: 04/2026
        """
        res3 = extract_pharma_entities(text_dom_useby)
        self.assertEqual(res3["mfg_date"], "05/2023")
        self.assertEqual(res3["expiry_date"], "04/2026")

    # 6. Noise Filtering: Exclude MRP Prices, License Numbers, and Years in Text
    def test_noise_filtering_prices_and_licenses(self):
        text = """
        CIPLA HEALTHCARE LTD
        PARACETAMOL TABLETS IP 500mg
        Mfg Lic No: 28/2012/DRUGS
        Est. Year: 1985
        Batch No: PARA2026
        MRP Rs. 35.00 Incl. of all taxes
        MFG: 05/2023
        EXP: 04/2026
        Customer Care: 1800-22-2024
        """
        res = extract_pharma_entities(text)
        self.assertEqual(res["batch_number"], "PARA2026")
        self.assertEqual(res["mfg_date"], "05/2023")
        self.assertEqual(res["expiry_date"], "04/2026")
        self.assertEqual(res["mfg_status"], "CONFIDENT")
        self.assertEqual(res["exp_status"], "CONFIDENT")

    # 7. Date Sequence Anomaly Cross-Validation (MFG > EXP)
    def test_date_anomaly_cross_validation(self):
        text = """
        SUSPECT MEDICINE TABLETS
        Batch: ANOM100
        MFG: 12/2027
        EXP: 01/2024
        """
        res = extract_pharma_entities(text)
        self.assertIsNotNone(res["date_validation_message"])
        self.assertIn("Date sequence anomaly", res["date_validation_message"])
        self.assertTrue(res["review_required"])
        self.assertEqual(res["mfg_status"], "UNCLEAR")
        self.assertEqual(res["exp_status"], "UNCLEAR")

    # 8. Missing Date Handling (Flags for Manual Review without Guessing)
    def test_missing_date_flags_manual_review(self):
        text = """
        PARACETAMOL 500mg TABLETS
        Batch No: PARA2026
        """
        res = extract_pharma_entities(text)
        self.assertIsNone(res["mfg_date"])
        self.assertIsNone(res["expiry_date"])
        self.assertEqual(res["mfg_status"], "NOT_DETECTED")
        self.assertEqual(res["exp_status"], "NOT_DETECTED")
        self.assertTrue(res["review_required"])

    # 9. Pantosec-Style Vertical Stamp and OCR Label Variants
    def test_pantosec_vertical_stamp_and_batch(self):
        text = """
        CIPLA
        Pantosec
        Pantoprazole Tablets IP 40 mg
        B.No. 26A-30
        MFO. 03/2024
        EXP. 12/2028
        """
        res = extract_pharma_entities(text)
        self.assertEqual(res["medicine_name"], "Pantosec")
        self.assertEqual(res["manufacturer"], "Cipla")
        self.assertEqual(res["batch_number"], "26A-30")
        self.assertEqual(res["mfg_date"], "03/2024")
        self.assertEqual(res["expiry_date"], "12/2028")

        fallback = extract_pharma_entities("Cipla Pantosec 26A-30")
        self.assertEqual(fallback["batch_number"], "26A-30")

        compact = extract_pharma_entities("Cipla Pantosec MFO.032024 0P.122028")
        self.assertEqual(compact["mfg_date"], "03/2024")
        self.assertEqual(compact["expiry_date"], "12/2028")

    def test_rotated_date_pass_maps_boxes_to_original_image(self):
        class FakeRotatedOcr:
            def __init__(self):
                self.calls = 0

            def __call__(self, image):
                self.calls += 1
                if self.calls < 3:
                    return None, None
                return [
                    ([[20, 100], [130, 100], [130, 130], [20, 130]], "MFD. 03/2024", 0.96),
                    ([[20, 160], [140, 160], [140, 190], [20, 190]], "EXP. 12/2028", 0.95),
                ], None

        img = Image.new('RGB', (320, 180), color=(240, 240, 240))
        buf = io.BytesIO()
        img.save(buf, format='PNG')
        fake_engine = FakeRotatedOcr()

        with patch.object(ocr_engine, '_rapidocr_engine', None), patch('rapidocr_onnxruntime.RapidOCR', return_value=fake_engine):
            res = process_image(buf.getvalue(), "rotated_stamp.png")

        self.assertGreaterEqual(fake_engine.calls, 3)
        self.assertEqual(res["mfg_date"], "03/2024")
        self.assertEqual(res["expiry_date"], "12/2028")
        self.assertEqual(res["engine_used"], "rapidocr_onnxruntime_rotation_enhanced")

    # 10. Synthetic Image OCR Processing Test
    def test_synthetic_image_ocr(self):
        img = Image.new('RGB', (750, 360), color=(248, 249, 250))
        d = ImageDraw.Draw(img)
        d.text((40, 30), 'CIPLA PHARMACEUTICALS', fill=(15, 23, 42))
        d.text((40, 80), 'PARACETAMOL TABLETS IP 500mg', fill=(15, 23, 42))
        d.text((40, 140), 'Batch No: PARA2026', fill=(15, 23, 42))
        d.text((40, 190), 'MFD DATE: 01/2024', fill=(15, 23, 42))
        d.text((40, 240), 'EXP DATE: 12/2028', fill=(15, 23, 42))
        d.text((40, 290), 'MRP Rs. 32.50', fill=(50, 50, 50))

        buf = io.BytesIO()
        img.save(buf, format='JPEG', quality=95)

        res = process_image(buf.getvalue(), "test_box.jpg")
        self.assertEqual(res["batch_number"], "PARA2026")
        self.assertEqual(res["medicine_name"], "Paracetamol")
        self.assertEqual(res["mfg_date"], "01/2024")
        self.assertEqual(res["expiry_date"], "12/2028")
        self.assertEqual(res["mfg_status"], "CONFIDENT")
        self.assertEqual(res["exp_status"], "CONFIDENT")
        self.assertFalse(res["review_required"])

    # 10. Blurry / Faint Packaging Simulation with Preprocessing
    def test_blurry_packaging_preprocessing(self):
        img = Image.new('RGB', (750, 320), color=(240, 240, 240))
        d = ImageDraw.Draw(img)
        d.text((30, 30), 'SUN PHARMA', fill=(50, 50, 50))
        d.text((30, 80), 'AMOXICILLIN 250mg', fill=(50, 50, 50))
        d.text((30, 140), 'B.NO: AMX1099', fill=(50, 50, 50))
        d.text((30, 190), 'MFG: 05/2022', fill=(60, 60, 60))
        d.text((30, 240), 'EXP: 11/2024', fill=(60, 60, 60))

        # Apply slight blur to simulate camera focus issue
        blurred = img.filter(ImageFilter.GaussianBlur(radius=0.7))

        buf = io.BytesIO()
        blurred.save(buf, format='JPEG', quality=85)

        res = process_image(buf.getvalue(), "blurry_foil.jpg")
        self.assertEqual(res["batch_number"], "AMX1099")
        self.assertEqual(res["expiry_date"], "11/2024")
        self.assertIn(res["exp_status"], ["CONFIDENT", "UNCLEAR"])

    # 11. Barcode & GS1 DataMatrix Payload Parsing
    def test_barcode_gs1_parsing(self):
        from ocr_engine import parse_barcode_payload
        gs1 = "(01)08901148234567(17)281231(10)PARA2026"
        res = parse_barcode_payload(gs1)
        self.assertEqual(res["batch"], "PARA2026")
        self.assertEqual(res["gtin"], "08901148234567")
        self.assertEqual(res["expiry"], "12/2028")

        linear = "AMX1099"
        res_linear = parse_barcode_payload(linear)
        self.assertEqual(res_linear["batch"], "AMX1099")

        qr_url = "https://pharmaverify.org/v?batch=VAL7782"
        res_qr = parse_barcode_payload(qr_url)
        self.assertEqual(res_qr["batch"], "VAL7782")


class TestOcrServerConcurrency(unittest.TestCase):

    def test_health_responds_while_extraction_is_blocked(self):
        import app

        started = threading.Event()
        release = threading.Event()
        request_errors = []

        def slow_process_image(image_bytes, filename="upload.jpg"):
            started.set()
            release.wait(timeout=5)
            return {"raw_text": "test", "confidence": 1.0}

        server = app.create_server(0)
        server_thread = threading.Thread(target=server.serve_forever, daemon=True)
        server_thread.start()
        base_url = f"http://127.0.0.1:{server.server_address[1]}"

        def run_extract():
            try:
                request = urllib.request.Request(base_url + "/extract", data=b"test-image", method="POST")
                with urllib.request.urlopen(request, timeout=10) as response:
                    response.read()
            except Exception as exc:
                request_errors.append(exc)

        extract_thread = threading.Thread(target=run_extract, daemon=True)
        try:
            with patch.object(app, 'process_image', side_effect=slow_process_image):
                extract_thread.start()
                self.assertTrue(started.wait(timeout=2))
                health_started = time.perf_counter()
                with urllib.request.urlopen(base_url + "/health", timeout=2) as response:
                    self.assertEqual(response.status, 200)
                    response.read()
                self.assertLess(time.perf_counter() - health_started, 1.5)
                release.set()
                extract_thread.join(timeout=10)
        finally:
            release.set()
            extract_thread.join(timeout=10)
            server.shutdown()
            server.server_close()
            server_thread.join(timeout=5)

        self.assertFalse(extract_thread.is_alive())
        self.assertEqual(request_errors, [])


if __name__ == '__main__':
    unittest.main()
