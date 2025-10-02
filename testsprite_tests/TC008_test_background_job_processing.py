import requests

BASE_URL = "http://localhost:3000"
TIMEOUT = 30

def test_background_job_processing():
    url = f"{BASE_URL}/api/inngest"
    headers = {
        "Content-Type": "application/json",
        "User-Agent": "STASH-Test-Client"
    }
    # Assuming Inngest background jobs require a job payload.
    # Because no specific payload described, send an empty job payload or a minimal valid job.
    payload = {
        "name": "STASH_BackgroundJob_Test",
        "data": {}
    }

    try:
        response = requests.post(url, json=payload, headers=headers, timeout=TIMEOUT)
        response.raise_for_status()
        json_data = response.json()
    except requests.exceptions.RequestException as e:
        assert False, f"Request to process background job failed: {e}"
    except ValueError:
        assert False, "Response is not valid JSON"

    # Validate response success status and expected keys indicating successful job processing
    assert response.status_code == 200, f"Expected status code 200, got {response.status_code}"
    # The PRD does not specify response schema for job processing, so just check no error field and JSON type
    assert isinstance(json_data, dict), "Response JSON is not an object"
    # If there is a specific success message or field, validate it here. Since unspecified, assume success if no error.
    assert "error" not in json_data, f"Background job processing returned error: {json_data.get('error')}"

test_background_job_processing()