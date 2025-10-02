import requests
import datetime

BASE_URL = "http://localhost:3000"
TIMEOUT = 30
HEADERS = {
    "Content-Type": "application/json",
    # Assuming an authorization token is required; replace 'your_auth_token' accordingly or remove if not needed.
    # "Authorization": "Bearer your_auth_token"
}

def test_transaction_creation_and_retrieval():
    created_transaction_ids = []
    created_account_id = None

    try:
        # Step 1: Create a financial account for transactions (required accountId)
        account_payload = {
            "name": "STASH Test Account",
            "type": "CURRENT",
            "balance": 1000,
            "currency": "USD",
            "isDefault": True
        }
        account_res = requests.post(
            f"{BASE_URL}/api/accounts",
            json=account_payload,
            headers=HEADERS,
            timeout=TIMEOUT
        )
        assert account_res.status_code == 200, f"Account creation failed: {account_res.text}"
        account_data = account_res.json()
        created_account_id = account_data.get("id") or account_data.get("accountId") or None
        assert created_account_id is not None, "No account ID returned on account creation"

        # Step 2: Prepare multiple transactions with various types, amounts, categories, and recurring options
        transaction_payloads = [
            {
                "type": "INCOME",
                "amount": 1500.00,
                "description": "Monthly salary - STASH",
                "date": datetime.datetime.utcnow().isoformat() + "Z",
                "category": "Salary",
                "accountId": created_account_id,
                "isRecurring": True,
                "recurringInterval": "MONTHLY"
            },
            {
                "type": "EXPENSE",
                "amount": 200.50,
                "description": "Groceries shopping at STASH Market",
                "date": datetime.datetime.utcnow().isoformat() + "Z",
                "category": "Groceries",
                "accountId": created_account_id,
                "isRecurring": False
            },
            {
                "type": "EXPENSE",
                "amount": 75.00,
                "description": "Subscription to STASH Fitness",
                "date": datetime.datetime.utcnow().isoformat() + "Z",
                "category": "Subscription",
                "accountId": created_account_id,
                "isRecurring": True,
                "recurringInterval": "MONTHLY"
            }
        ]

        for payload in transaction_payloads:
            res = requests.post(
                f"{BASE_URL}/api/transactions",
                json=payload,
                headers=HEADERS,
                timeout=TIMEOUT
            )
            assert res.status_code == 200, f"Transaction creation failed: {res.text}"
            data = res.json()
            transaction_id = data.get("id") or data.get("transactionId") or None
            assert transaction_id is not None, "No transaction ID returned after creation"
            created_transaction_ids.append(transaction_id)

        # Step 3: Retrieve transactions list
        get_res = requests.get(
            f"{BASE_URL}/api/transactions",
            headers=HEADERS,
            timeout=TIMEOUT
        )
        assert get_res.status_code == 200, f"Fetching transactions failed: {get_res.text}"
        transactions = get_res.json()
        assert isinstance(transactions, list), "Transactions response is not a list"

        # Step 4: Validate that created transactions are present in the retrieved list
        retrieved_transaction_ids = {t.get("id") or t.get("transactionId") for t in transactions}
        for tid in created_transaction_ids:
            assert tid in retrieved_transaction_ids, f"Transaction ID {tid} not found in retrieved transactions"

    finally:
        # Cleanup: Delete created transactions
        for tid in created_transaction_ids:
            try:
                requests.delete(
                    f"{BASE_URL}/api/transactions/{tid}",
                    headers=HEADERS,
                    timeout=TIMEOUT
                )
            except Exception:
                pass
        # Cleanup: Delete created account
        if created_account_id:
            try:
                requests.delete(
                    f"{BASE_URL}/api/accounts/{created_account_id}",
                    headers=HEADERS,
                    timeout=TIMEOUT
                )
            except Exception:
                pass

test_transaction_creation_and_retrieval()