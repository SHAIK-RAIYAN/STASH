import requests

BASE_URL = "http://localhost:3000"
TIMEOUT = 30
HEADERS = {
    "Accept": "text/html",
    "User-Agent": "STASH-TestClient/1.0"
}

def test_user_authentication_sign_in_and_sign_up():
    # Test Sign Up page rendering
    try:
        sign_up_response = requests.get(f"{BASE_URL}/sign-up", headers=HEADERS, timeout=TIMEOUT)
        assert sign_up_response.status_code == 200, f"Expected 200 OK but got {sign_up_response.status_code}"
        assert "STASH" in sign_up_response.text or "stash" in sign_up_response.text, "STASH branding missing in sign-up page"
    except requests.RequestException as e:
        assert False, f"Sign-up page request failed: {e}"

    # Test Sign In page rendering
    try:
        sign_in_response = requests.get(f"{BASE_URL}/sign-in", headers=HEADERS, timeout=TIMEOUT)
        assert sign_in_response.status_code == 200, f"Expected 200 OK but got {sign_in_response.status_code}"
        assert "STASH" in sign_in_response.text or "stash" in sign_in_response.text, "STASH branding missing in sign-in page"
    except requests.RequestException as e:
        assert False, f"Sign-in page request failed: {e}"

test_user_authentication_sign_in_and_sign_up()