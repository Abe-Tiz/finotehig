from integrations.kyc import get_kyc_provider
from models.kyc_verification import create_kyc


def submit_kyc(*, user_id, document_type, document_number,
               document_front_url, document_back_url=None, selfie_url=None):
    provider = get_kyc_provider()
    urls = [u for u in [document_front_url, document_back_url, selfie_url] if u]
    result = provider.submit(
        user_id=str(user_id),
        document_type=document_type,
        document_urls=urls,
    )
    return create_kyc(
        user_id=user_id,
        document_type=document_type,
        document_number=document_number,
        document_front_url=document_front_url,
        document_back_url=document_back_url,
        selfie_url=selfie_url,
        provider_reference=result.get("provider_reference"),
    )