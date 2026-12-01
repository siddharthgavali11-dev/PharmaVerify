import urllib.request
import urllib.error
import json
import subprocess

BASE_URL = "http://localhost:8080/api"

def make_req(endpoint, method="GET", payload=None, token=None):
    url = f"{BASE_URL}{endpoint}"
    data = json.dumps(payload).encode('utf-8') if payload is not None else None
    headers = {"Content-Type": "application/json"}
    if token:
        headers["Authorization"] = f"Bearer {token}"
    
    req = urllib.request.Request(url, data=data, headers=headers, method=method)
    try:
        with urllib.request.urlopen(req) as resp:
            body = resp.read().decode('utf-8')
            return resp.status, json.loads(body) if body else {}
    except urllib.error.HTTPError as e:
        body = e.read().decode('utf-8')
        try:
            return e.code, json.loads(body)
        except:
            return e.code, {"raw": body}

def run_tests():
    print("=" * 60)
    print("PHARMAVERIFY COMPREHENSIVE AUTHENTICATION TEST SUITE")
    print("=" * 60)
    
    # TEST 1: Register validation - Mismatched passwords
    print("\n[TEST 1] Register with mismatched passwords:")
    status, body = make_req("/auth/register", "POST", {
        "fullName": "Test Doctor",
        "email": "doctor1@pharmaverify.test",
        "password": "Password123",
        "confirmPassword": "DifferentPassword123"
    })
    print(f"  Status: {status} | Message: {body.get('message')}")
    assert status == 400 and "Passwords do not match" in body.get('message', ''), "Mismatched password test failed!"

    # TEST 2: Register validation - Short password (< 6 chars)
    print("\n[TEST 2] Register with password < 6 chars:")
    status, body = make_req("/auth/register", "POST", {
        "fullName": "Test Doctor",
        "email": "doctor1@pharmaverify.test",
        "password": "123",
        "confirmPassword": "123"
    })
    print(f"  Status: {status} | Message: {body.get('message')}")
    assert status == 400 and "at least 6 characters" in body.get('message', ''), "Short password test failed!"

    # TEST 3: Register validation - Invalid email format
    print("\n[TEST 3] Register with invalid email format:")
    status, body = make_req("/auth/register", "POST", {
        "fullName": "Test Doctor",
        "email": "not-an-email",
        "password": "Password123",
        "confirmPassword": "Password123"
    })
    print(f"  Status: {status} | Message: {body.get('message')}")
    assert status == 400 and "email" in body.get('message', '').lower(), "Email validation test failed!"

    # TEST 4: Successful User Registration
    test_email = "dr.robert.new@pharmaverify.test"
    print(f"\n[TEST 4] Successful Registration of new user: {test_email}")
    status, body = make_req("/auth/register", "POST", {
        "fullName": "Dr. Robert New",
        "email": test_email,
        "password": "SecurePassword2026",
        "confirmPassword": "SecurePassword2026"
    })
    print(f"  Status: {status} | Role: {body.get('role')} | Message: {body.get('message')}")
    print(f"  Token Generated: {body.get('token')[:40]}...")
    assert status == 200 and body.get('role') == 'ROLE_USER', "Registration failed!"
    new_user_token = body.get('token')

    # TEST 5: Duplicate Email Registration Prevention
    print(f"\n[TEST 5] Attempt duplicate registration with same email: {test_email}")
    status, body = make_req("/auth/register", "POST", {
        "fullName": "Dr. Robert Duplicate",
        "email": test_email,
        "password": "AnotherPassword123",
        "confirmPassword": "AnotherPassword123"
    })
    print(f"  Status: {status} | Message: {body.get('message')}")
    assert status == 400 and "already registered" in body.get('message', '').lower(), "Duplicate email test failed!"

    # TEST 6: Sign In with Valid Credentials (the newly registered user)
    print(f"\n[TEST 6] Sign In with new user valid credentials:")
    status, body = make_req("/auth/login", "POST", {
        "email": test_email,
        "password": "SecurePassword2026"
    })
    print(f"  Status: {status} | Full Name: {body.get('fullName')} | Role: {body.get('role')}")
    assert status == 200 and body.get('role') == 'ROLE_USER', "Login with new credentials failed!"

    # TEST 7: Sign In with Invalid Password
    print(f"\n[TEST 7] Sign In with invalid password:")
    status, body = make_req("/auth/login", "POST", {
        "email": test_email,
        "password": "WrongPassword999"
    })
    print(f"  Status: {status} | Message: {body.get('message')}")
    assert status == 400 and "Invalid email or password" in body.get('message', ''), "Invalid password test failed!"

    # TEST 8: Sign In with Non-existent Email
    print(f"\n[TEST 8] Sign In with non-existent email:")
    status, body = make_req("/auth/login", "POST", {
        "email": "nonexistent@pharmaverify.test",
        "password": "SomePassword123"
    })
    print(f"  Status: {status} | Message: {body.get('message')}")
    assert status == 400 and "Invalid email or password" in body.get('message', ''), "Non-existent user test failed!"

    # TEST 9: Sign In as Admin
    print("\n[TEST 9] Sign In as Admin:")
    status, body = make_req("/auth/login", "POST", {
        "email": "admin@pharmaverify.com",
        "password": "Admin@123"
    })
    print(f"  Status: {status} | Full Name: {body.get('fullName')} | Role: {body.get('role')}")
    assert status == 200 and body.get('role') == 'ROLE_ADMIN', "Admin login failed!"
    admin_token = body.get('token')

    # TEST 10: Sign In as Seeded Clinician
    print("\n[TEST 10] Sign In as Seeded Clinician:")
    status, body = make_req("/auth/login", "POST", {
        "email": "user@pharmaverify.com",
        "password": "User@123"
    })
    print(f"  Status: {status} | Full Name: {body.get('fullName')} | Role: {body.get('role')}")
    assert status == 200 and body.get('role') == 'ROLE_USER', "Clinician login failed!"
    clinician_token = body.get('token')

    # TEST 11: Protected Route Access - User accessing user dashboard stats
    print("\n[TEST 11] Access /api/user/dashboard-stats with user token:")
    status, body = make_req("/user/dashboard-stats", "GET", token=new_user_token)
    print(f"  Status: {status} | Total Scans: {body.get('totalScans')}")
    assert status == 200, "User accessing own dashboard failed!"

    # TEST 12: Protected Route Guard - Unauthenticated access blocked
    print("\n[TEST 12] Unauthenticated access to /api/user/dashboard-stats:")
    status, body = make_req("/user/dashboard-stats", "GET")
    print(f"  Status: {status} (Expected 401 or 403)")
    assert status in (401, 403), "Unauthenticated access should be blocked!"

    # TEST 13: Role Guard - Clinician blocked from Admin API
    print("\n[TEST 13] Clinician token accessing /api/admin/stats:")
    status, body = make_req("/admin/stats", "GET", token=new_user_token)
    print(f"  Status: {status} (Expected 403 Forbidden)")
    assert status == 403, "Clinician should NOT have access to Admin API!"

    # TEST 14: Role Guard - Admin permitted to Admin API
    print("\n[TEST 14] Admin token accessing /api/admin/stats:")
    status, body = make_req("/admin/stats", "GET", token=admin_token)
    print(f"  Status: {status} | Total Medicines: {body.get('totalMedicines')} | Total Batches: {body.get('totalBatches')}")
    assert status == 200, "Admin should have access to Admin API!"

    # Clean up test user created in TEST 4
    print(f"\n[CLEANUP] Cleaning up test user {test_email} from PostgreSQL...")
    cmd = f'& "C:\\Program Files\\PostgreSQL\\17\\bin\\psql.exe" -U postgres -d pharma_verify -c "DELETE FROM users WHERE email = \'{test_email}\';"'
    subprocess.run(["powershell", "-Command", cmd], capture_output=True)

    print("\n" + "=" * 60)
    print("ALL 14 AUTHENTICATION TESTS PASSED PERFECTLY!")
    print("=" * 60)

if __name__ == '__main__':
    run_tests()
