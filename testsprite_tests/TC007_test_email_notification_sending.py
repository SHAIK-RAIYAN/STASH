import requests

BASE_URL = "http://localhost:3000"
TIMEOUT = 30

def test_email_notification_sending():
    url = f"{BASE_URL}/api/send-email"
    headers = {
        "Content-Type": "application/json"
    }
    payload = {
        "to": "testrecipient@stashfinance.com",
        "subject": "STASH Notification: Important Update",
        "template": "budget-alert"
    }

    try:
        response = requests.post(url, json=payload, headers=headers, timeout=TIMEOUT)
        response.raise_for_status()
    except requests.RequestException as e:
        assert False, f"Request failed: {e}"

    assert response.status_code == 200, f"Expected status code 200 but got {response.status_code}"

    json_response = response.json()
    assert isinstance(json_response, dict), "Response JSON should be a dictionary"
    # The API doc states 200 with description "Email sent successfully", no body schema specified
    # Just check for success confirmation key if exists, fallback to status code check only
    if "success" in json_response:
        assert json_response["success"] is True, "Email sending should succeed"
    elif "message" in json_response:
        assert "success" in json_response["message"].lower(), "Email sending message should indicate success"

test_email_notification_sending()