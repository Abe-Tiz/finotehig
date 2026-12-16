import requests
import hmac
import hashlib
import json

# 1. Configuration
# Make sure this matches your .env secret exactly
SECRET = "bb9a115669bff565d59c3c5af79db49dc81c84cb315ab6e2673b729463db040d021497e2911767b0fa0b8c7781eac4825044d1328a01828e61f7042b1855b858" 

# Your local Flask server
URL = "http://localhost:5000/api/v1/payments/webhook"

# 2. The Payload
# ⚠️ IMPORTANT: Replace this tx_ref with the `addispay_tx_ref` from your MongoDB payments collection
payload = {
    "tx_ref": "testPay1793984833528", # <--- CHANGE THIS
    "status": "success",
    "amount": 100.50
}

# 3. Serialize to exact JSON string (removing spaces so the hash matches Flask's raw bytes)
raw_body = json.dumps(payload, separators=(',', ':'))

# 4. Generate HMAC Signature
signature = hmac.new(
    SECRET.encode('utf-8'),
    raw_body.encode('utf-8'),
    hashlib.sha256
).hexdigest()

print(f"🚀 Sending payload: {raw_body}")
print(f"🔑 Generated Signature: {signature}\n")

# 5. Send Request
headers = {
    "Content-Type": "application/json",
    "X-Addipay-Signature": signature # Ensure this matches your BaseConfig header name
}

response = requests.post(URL, data=raw_body, headers=headers)

print(f"📥 Response Status: {response.status_code}")
print(f"📥 Response Body: {response.text}")