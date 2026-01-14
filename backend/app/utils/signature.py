"""
Signature Utilities - HMAC verification for callbacks
"""
import hmac
import hashlib
import json
from typing import Dict, Any, Optional

def generate_signature(payload: Dict[str, Any], secret: str) -> str:
    """Generate HMAC-SHA256 signature for payload"""
    payload_str = json.dumps(payload, separators=(',', ':'), sort_keys=True)
    return hmac.new(
        secret.encode(),
        payload_str.encode(),
        hashlib.sha256
    ).hexdigest()

def verify_signature(payload: Dict[str, Any], signature: str, secret: str) -> bool:
    """Verify HMAC-SHA256 signature"""
    if not signature or not secret:
        return False
    expected = generate_signature(payload, secret)
    return hmac.compare_digest(signature, expected)

def verify_callback_signature(body: Dict[str, Any], signature: Optional[str], secret: str) -> bool:
    """Verify Launcx callback signature"""
    if not signature or not secret:
        return False
    
    # Launcx uses JSON stringify without sorting
    payload_str = json.dumps(body or {})
    expected = hmac.new(
        secret.encode(),
        payload_str.encode(),
        hashlib.sha256
    ).hexdigest()
    
    return hmac.compare_digest(signature, expected)
