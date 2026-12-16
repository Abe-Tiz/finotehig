import os
import smtplib
from email.message import EmailMessage


class SmtpEmailProvider:
    def __init__(self):
        self.host = os.getenv("SMTP_HOST")
        self.port = int(os.getenv("SMTP_PORT", "587"))
        self.username = os.getenv("SMTP_USERNAME")
        self.password = os.getenv("SMTP_PASSWORD")
        self.sender = os.getenv("SMTP_FROM_EMAIL") or self.username
        self.use_tls = os.getenv("SMTP_USE_TLS", "true").lower() in {"1", "true", "yes", "on"}

    def send(self, to, subject, html, text):
        if not self.sender:
            return {"success": False, "error": "SMTP_FROM_EMAIL is required"}
        message = EmailMessage()
        message["From"] = self.sender
        message["To"] = to
        message["Subject"] = subject
        message.set_content(text)
        message.add_alternative(html, subtype="html")
        try:
            if self.port == 465:
                client = smtplib.SMTP_SSL(self.host, self.port, timeout=20)
            else:
                client = smtplib.SMTP(self.host, self.port, timeout=20)
            with client:
                if self.use_tls and self.port != 465:
                    client.starttls()
                if self.username:
                    client.login(self.username, self.password or "")
                client.send_message(message)
            return {"success": True}
        except Exception as exc:
            return {"success": False, "error": str(exc)}


def get_email_provider():
    if os.getenv("SMTP_HOST"):
        return SmtpEmailProvider()

    class MockEmailProvider:
        is_mock = True

        def send(self, to, subject, html, text):
            print(f"[EMAIL SENT] To: {to} | Subject: {subject}")
            return {"success": True, "provider_ref": "mock_email_123"}
    return MockEmailProvider()
