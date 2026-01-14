"""
Cryptography Utilities - Encryption for sensitive data
"""
import os
import base64
import hashlib
from cryptography.fernet import Fernet
from typing import Optional

# Generate a key from environment or use default (change in production!)
def get_encryption_key() -> bytes:
    """Get or generate encryption key"""
    key_str = os.environ.get("ENCRYPTION_KEY", "default-32-byte-key-change-prod!")
    # Ensure key is 32 bytes for Fernet
    key_hash = hashlib.sha256(key_str.encode()).digest()
    return base64.urlsafe_b64encode(key_hash)

fernet = Fernet(get_encryption_key())

def encrypt_value(value: str) -> str:
    """Encrypt a string value"""
    if not value:
        return value
    encrypted = fernet.encrypt(value.encode())
    return encrypted.decode()

def decrypt_value(encrypted_value: str) -> str:
    """Decrypt an encrypted string value"""
    if not encrypted_value:
        return encrypted_value
    try:
        decrypted = fernet.decrypt(encrypted_value.encode())
        return decrypted.decode()
    except Exception:
        # If decryption fails, return as-is (might be unencrypted)
        return encrypted_value
