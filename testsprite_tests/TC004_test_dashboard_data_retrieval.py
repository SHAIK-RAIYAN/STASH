import requests

BASE_URL = "http://localhost:3000"
TIMEOUT = 30

def test_dashboard_data_retrieval():
    url = f"{BASE_URL}/api/dashboard"
    headers = {
        "Accept": "application/json",
        # Include any required headers for authentication if applicable
        # "Authorization": "Bearer <token>"
    }
    try:
        response = requests.get(url, headers=headers, timeout=TIMEOUT)
    except requests.RequestException as e:
        assert False, f"Request failed: {e}"

    assert response.status_code == 200, f"Expected status code 200 but got {response.status_code}"

    try:
        data = response.json()
    except ValueError:
        assert False, "Response is not a valid JSON"

    # Expected keys based on description: account summaries, transaction overviews, budget progress
    # These keys may be named accordingly in the response JSON
    # We'll check for presence and non-empty content where appropriate

    # Checking STASH branding in response data - we assume there's some branding used in strings/titles
    # Example: Confirm 'STASH' appears in any string fields in the dashboard data
    def check_stash_branding(obj):
        if isinstance(obj, dict):
            for v in obj.values():
                if check_stash_branding(v):
                    return True
        elif isinstance(obj, list):
            for item in obj:
                if check_stash_branding(item):
                    return True
        elif isinstance(obj, str):
            if "STASH" in obj:
                return True
        return False

    # Assert dashboard data contains at least one of these keys and that the branding is present somewhere
    keys_required = ["accountSummaries", "transactionOverviews", "budgetProgress"]
    keys_present = any(key in data for key in keys_required)
    assert keys_present, f"Dashboard data missing expected keys: {keys_required}"

    # Assert keys are present and not empty
    for key in keys_required:
        if key in data:
            value = data[key]
            assert value is not None, f"{key} is None"
            if isinstance(value, (list, dict)):
                assert len(value) > 0, f"{key} is empty"

    # Assert STASH branding appears somewhere in the data (e.g. labels, titles)
    branding_present = check_stash_branding(data)
    assert branding_present, "STASH branding not found anywhere in dashboard data"

test_dashboard_data_retrieval()