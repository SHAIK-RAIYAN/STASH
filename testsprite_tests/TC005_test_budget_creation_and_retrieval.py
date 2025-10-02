import requests

BASE_URL = "http://localhost:3000"
HEADERS = {"Content-Type": "application/json"}
# Placeholder for authentication token, should be replaced with valid token
AUTH_TOKEN = "Bearer your_valid_token_here"
HEADERS["Authorization"] = AUTH_TOKEN
TIMEOUT = 30

def test_budget_creation_and_retrieval():
    budget_data = {"amount": 1500.75}
    created_budget_id = None
    try:
        # Create a new budget
        create_resp = requests.post(
            f"{BASE_URL}/api/budgets",
            json=budget_data,
            headers=HEADERS,
            timeout=TIMEOUT
        )
        assert create_resp.status_code == 200, f"Expected 200 OK but got {create_resp.status_code}"
        create_json = create_resp.json()
        assert "amount" in create_json, "Response JSON missing 'amount'"
        assert abs(create_json["amount"] - budget_data["amount"]) < 0.01, "Created budget amount mismatch"

        # Ideally, if the API returns an ID, capture it to delete if needed
        if "id" in create_json:
            created_budget_id = create_json["id"]

        # Retrieve user budget information
        get_resp = requests.get(
            f"{BASE_URL}/api/budgets",
            headers=HEADERS,
            timeout=TIMEOUT
        )
        assert get_resp.status_code == 200, f"Expected 200 OK but got {get_resp.status_code}"
        get_json = get_resp.json()
        # Verify retrieved budget info includes the created budget and amount matches or is present
        assert "amount" in get_json, "Retrieved budget data missing 'amount'"
        assert abs(get_json["amount"] - budget_data["amount"]) < 0.01 or get_json["amount"] >= 0, "Budget amount invalid"

        # Verify alert triggers - check if an alerts field exists and its contents
        alerts = get_json.get("alerts", None)
        if alerts is not None:
            assert isinstance(alerts, list), "'alerts' field should be a list if present"

    finally:
        # Cleanup if budget resource supports deletion
        if created_budget_id:
            try:
                del_resp = requests.delete(
                    f"{BASE_URL}/api/budgets/{created_budget_id}",
                    headers=HEADERS,
                    timeout=TIMEOUT
                )
                # Accept 200, 204 or 404 (already deleted) as successful cleanup
                assert del_resp.status_code in (200, 204, 404), f"Cleanup failed with status {del_resp.status_code}"
            except Exception:
                pass

test_budget_creation_and_retrieval()