import requests

BASE_URL = "http://localhost:3000"
HEADERS = {
    "Content-Type": "application/json",
    "User-Agent": "STASH-Test-Client/1.0"
}
TIMEOUT = 30


def test_account_creation_and_retrieval():
    accounts_to_create = [
        {"name": "Primary Checking", "type": "CURRENT", "balance": 2500.75, "currency": "USD", "isDefault": True},
        {"name": "Vacation Savings", "type": "SAVINGS", "balance": 12000.00, "currency": "EUR", "isDefault": False},
        {"name": "Investment Account", "type": "CURRENT", "balance": 50000.50, "currency": "GBP", "isDefault": False},
    ]
    created_account_ids = []

    try:
        # Create multiple accounts
        for account in accounts_to_create:
            response = requests.post(
                f"{BASE_URL}/api/accounts",
                headers=HEADERS,
                json=account,
                timeout=TIMEOUT,
            )
            assert response.status_code == 200, f"Failed to create account {account['name']}, status: {response.status_code}"
            json_response = response.json()
            # Validate presence of expected keys and values
            assert "name" in json_response and json_response["name"] == account["name"], "Account name mismatch"
            assert "type" in json_response and json_response["type"] == account["type"], "Account type mismatch"
            assert "balance" in json_response and abs(json_response["balance"] - account["balance"]) < 0.01, "Account balance mismatch"
            assert "currency" in json_response and json_response["currency"] == account["currency"], "Account currency mismatch"
            created_account_ids.append(json_response.get("id") or json_response.get("_id"))
            # Check that account name does NOT contain STASH branding directly
            assert "STASH" not in json_response.get("name", ""), "Account name should not contain STASH branding directly"

        # Retrieve list of user accounts
        get_response = requests.get(
            f"{BASE_URL}/api/accounts",
            headers=HEADERS,
            timeout=TIMEOUT,
        )
        assert get_response.status_code == 200, f"Failed to retrieve accounts, status: {get_response.status_code}"
        accounts_list = get_response.json()
        assert isinstance(accounts_list, list), "Accounts list should be a list"

        # Validate all created accounts are in retrieved list
        retrieved_ids = {acc.get("id") or acc.get("_id") for acc in accounts_list}
        for acc_id in created_account_ids:
            assert acc_id in retrieved_ids, f"Created account ID {acc_id} missing in retrieved accounts"

    finally:
        # Clean up: delete created accounts
        for acc_id in created_account_ids:
            try:
                del_response = requests.delete(
                    f"{BASE_URL}/api/accounts/{acc_id}",
                    headers=HEADERS,
                    timeout=TIMEOUT,
                )
                assert del_response.status_code in (200, 204), f"Failed to delete account ID {acc_id}, status: {del_response.status_code}"
            except Exception:
                # Ignore deletion errors during cleanup
                pass


test_account_creation_and_retrieval()
