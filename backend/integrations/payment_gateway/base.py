"""Payment gateway abstraction — SRS FR-38."""

from abc import ABC, abstractmethod


class PaymentGateway(ABC):
    name: str = "base"

    @abstractmethod
    def create_intent(
        self,
        *,
        amount_minor: int,
        currency: str,
        reference: str,
        metadata: dict | None = None,
    ) -> dict:
        """
        Returns {gateway_txn_id, checkout_url, status, raw}.
        """

    @abstractmethod
    def verify_webhook(self, *, headers: dict, body: bytes) -> dict:
        """Verify signature and return {valid, reference, status, gateway_txn_id}."""