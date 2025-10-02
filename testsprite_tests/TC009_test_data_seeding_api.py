import requests

def test_data_seeding_api():
    base_url = "http://localhost:3000"
    seed_endpoint = f"{base_url}/api/seed"
    headers = {
        "Content-Type": "application/json",
        "User-Agent": "STASH-TestClient/1.0"
    }
    try:
        response = requests.post(seed_endpoint, headers=headers, timeout=30)
        # Assert that the response status code is 200 OK
        assert response.status_code == 200, f"Expected status code 200, got {response.status_code}"
        # Assert response content indicates success (assuming JSON with message or similar)
        try:
            json_resp = response.json()
            success_msgs = ["Database seeded successfully", "success", "seeded"]
            # Check if any success phrase is present in response values
            assert any(any(msg in str(value).lower() for msg in success_msgs) for value in json_resp.values()), \
                f"Response JSON does not indicate successful seeding: {json_resp}"
        except ValueError:
            # If response is not JSON, just check text content
            resp_text_lower = response.text.lower()
            assert any(msg in resp_text_lower for msg in ["database seeded successfully", "success", "seeded"]), \
                f"Response text does not indicate successful seeding: {response.text}"
    except requests.RequestException as e:
        assert False, f"Data seeding API request failed with exception: {e}"

test_data_seeding_api()