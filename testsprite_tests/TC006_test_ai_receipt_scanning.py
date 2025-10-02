import requests

def test_ai_receipt_scanning():
    url = "http://localhost:3000/api/scan-receipt"
    headers = {
        "User-Agent": "STASH-AI-Finance-Platform-Test"
    }

    # Prepare a sample receipt image content (a small transparent PNG byte stream to simulate a file)
    # In a real scenario, you'd use an actual receipt image file.
    sample_image_content = (
        b"\x89PNG\r\n\x1a\n\x00\x00\x00\rIHDR\x00\x00\x00\x01"
        b"\x00\x00\x00\x01\x08\x06\x00\x00\x00\x1f\x15\xc4\x89"
        b"\x00\x00\x00\nIDATx\xdacd\xf8\x0f\x00\x01\x01\x01\x00"
        b"\x18\xdd\x04\xdb\x00\x00\x00\x00IEND\xaeB`\x82"
    )

    files = {
        "file": ("receipt.png", sample_image_content, "image/png")
    }

    try:
        response = requests.post(url, headers=headers, files=files, timeout=30)
        response.raise_for_status()
    except requests.RequestException as e:
        assert False, f"Request to AI Receipt Scanner API failed: {e}"

    # Validate response content-type
    content_type = response.headers.get("Content-Type", "")
    assert "application/json" in content_type, f"Expected JSON response, got {content_type}"

    data = response.json()

    # Basic validations on returned data to verify extracted transaction data presence and validity
    # Expecting a dictionary with extracted transaction info, e.g. amount, date, description, category
    assert isinstance(data, dict), "Response JSON should be an object/dictionary"

    # Check key fields that should be present according to AI receipt scanning feature logic
    expected_keys = {"amount", "date", "description", "category"}
    missing_keys = expected_keys - data.keys()
    assert not missing_keys, f"Missing keys in extraction result: {missing_keys}"

    # Validate amount is a positive number
    amount = data.get("amount")
    assert isinstance(amount, (int, float)) and amount > 0, f"Invalid amount: {amount}"

    # Validate date is a non-empty string (could be ISO date)
    date = data.get("date")
    assert isinstance(date, str) and date.strip(), "Invalid or empty date"

    # Validate description is a non-empty string
    description = data.get("description")
    assert isinstance(description, str) and description.strip(), "Invalid or empty description"

    # Validate category is a non-empty string
    category = data.get("category")
    assert isinstance(category, str) and category.strip(), "Invalid or empty category"

test_ai_receipt_scanning()