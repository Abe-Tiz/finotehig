# core/payment_exceptions.py
from core.exceptions import ValidationError

class AddisPayError(ValidationError):
    """Base exception for AddisPay errors."""
    def __init__(self, message, code=None, status_code=400):
        super().__init__(message)
        self.message = message
        self.code = code
        self.status_code = status_code

def handle_addispay_error(response_json: dict):
    """
    Parses AddisPay's failure response and raises the appropriate exception.
    """
    message = response_json.get("message", "An unknown error occurred with AddisPay.")
    status_code = response_json.get("status_code")
    try:
        status_code = int(status_code) if status_code is not None else None
    except (TypeError, ValueError):
        status_code = None

    # AddisPay's newer endpoints use ordinary HTTP status codes in addition
    # to legacy numeric provider error codes.
    http_error_map = {400: 400, 401: 401, 403: 403, 404: 404, 409: 409, 429: 429, 500: 502, 502: 502, 503: 503}
    if status_code in http_error_map:
        raise AddisPayError(message, code=status_code, status_code=http_error_map[status_code])
    
    # V2 API mapping based on the documentation
    error_map = {
        101: (400, "Invalid request format. Required parameters are missing."),
        102: (401, "Invalid API key or token."),
        103: (403, "Insufficient permissions for this action."),
        104: (404, "Requested resource not found."),
        105: (400, "Invalid payload format."),
        106: (409, "Duplicate request."),
        107: (401, "Invalid signature."),
        108: (401, "Session expired."),
        109: (429, "Rate limit exceeded. Please try again later."),
        111: (400, "Invalid API key."),
        112: (404, "Payment session not found."),
        114: (400, "Transaction amount mismatch."),
        115: (400, "Phone number not supported for this payment method."),
        116: (403, "Phone number is blocked."),
        201: (400, "Invalid or unsupported payment method."),
        202: (402, "Payment declined by the issuing bank."),
        203: (402, "Insufficient funds."),
        204: (402, "Payment processing error."),
        206: (408, "Transaction timeout."),
        207: (402, "Invalid currency."),
        209: (400, "Transaction amount exceeds allowable limit."),
        214: (403, "Service not available in test mode."),
        215: (402, "Refund request could not be processed."),
        224: (402, "Merchant insufficient balance for commission."),
        229: (503, "Service disabled. Please contact support."),
        231: (429, "Hold period active. Please wait."),
        301: (400, "Transaction flagged for potential fraud."),
        311: (500, "Internal Server Error at AddisPay."),
        
        # Telebirr Specific
        216: (402, "UAT Telebirr Payment Failed."),
        220: (402, "Prod Telebirr Payment Failed."),
        
        # CBE Specific
        218: (402, "UAT CBE Payment Failed."),
        
        # M-Pesa Specific
        219: (402, "UAT Mpessa Payment Failed."),
        221: (402, "Prod Mpessa Payment Failed."),
    }

    if status_code in error_map:
        http_status, default_msg = error_map[status_code]
        # Use the API's message if provided, otherwise use our mapped default
        final_message = message if message else default_msg
        raise AddisPayError(final_message, code=status_code, status_code=http_status)
    else:
        # Fallback for unmapped errors
        raise AddisPayError(f"AddisPay Error: {message}", code=status_code, status_code=400)
