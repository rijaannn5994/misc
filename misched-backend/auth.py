import os
from datetime import datetime, timedelta, timezone

from jose import jwt, JWTError
from passlib.context import CryptContext
from fastapi import HTTPException, Depends
from fastapi.security import HTTPAuthorizationCredentials, HTTPBearer
from sqlalchemy.orm import Session

from database import get_db
from models import User

# Configuration
SECRET = os.getenv("JWT_SECRET", "change_me_to_a_strong_secret_key")
ALGO = "HS256"

# Security utilities
pwd = CryptContext(schemes=["bcrypt"], deprecated="auto")
bearer = HTTPBearer(auto_error=True)

def hash_pw(raw: str) -> str:
    """Hashes a plain text password."""
    return pwd.hash(raw)

def verify_pw(raw: str, hashed: str) -> bool:
    """Verifies a plain text password against a hash."""
    return pwd.verify(raw, hashed)

def create_token(user: User) -> str:
    """Generates a JWT token for a user valid for 12 hours."""
    exp = datetime.now(timezone.utc) + timedelta(hours=12)
    payload = {
        "sub": str(user.id), 
        "role": user.role, 
        "exp": exp
    }
    return jwt.encode(payload, SECRET, algorithm=ALGO)

def get_current_user(
    creds: HTTPAuthorizationCredentials = Depends(bearer),
    db: Session = Depends(get_db),
) -> User:
    """Extracts the token from the request, decodes it, and returns the User."""
    token = creds.credentials
    try:
        data = jwt.decode(token, SECRET, algorithms=[ALGO])
        user_id = int(data.get("sub"))
    except (JWTError, TypeError, ValueError):
        raise HTTPException(status_code=401, detail="Invalid or expired token")

    user = db.query(User).filter(User.id == user_id).first()
    if not user:
        raise HTTPException(status_code=401, detail="User not found")
    
    return user

def require_role(*roles: str):
    """Dependency generator to restrict route access based on user roles."""
    def _inner(user: User = Depends(get_current_user)) -> User:
        if user.role not in roles:
            raise HTTPException(status_code=403, detail="Forbidden: Insufficient privileges")
        return user
    return _inner