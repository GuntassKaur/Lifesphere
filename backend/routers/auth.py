from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.orm import Session
from utils.database import get_db
from models.user import User
from schemas.auth import (
    UserRegisterRequest,
    UserLoginRequest,
    UserResponse,
    AuthTokenResponse
)
from utils.security import hash_password, verify_password, create_access_token
from utils.deps import get_current_user

router = APIRouter(
    prefix="/auth",
    tags=["Authentication"]
)


@router.post("/register", response_model=AuthTokenResponse, status_code=status.HTTP_201_CREATED)
def register(
    payload: UserRegisterRequest,
    db: Session = Depends(get_db)
):
    """
    Registers a new user account, hashes password with bcrypt, commits user to PostgreSQL,
    and returns an access token along with safe user profile information.
    """
    normalized_email = payload.email.strip().lower()

    # Reject duplicate email address
    existing_user = db.query(User).filter(
        User.email == normalized_email,
        User.deleted_at == None
    ).first()

    if existing_user:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="An account with this email address already exists."
        )

    # Hash password securely
    hashed_pwd = hash_password(payload.password)

    # Create new User entity
    new_user = User(
        full_name=payload.full_name.strip(),
        email=normalized_email,
        password_hash=hashed_pwd
    )

    try:
        db.add(new_user)
        db.commit()
        db.refresh(new_user)
    except Exception as e:
        db.rollback()
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail=f"Failed to create user account: {str(e)}"
        )

    # Issue JWT token
    access_token = create_access_token(user_id=new_user.id)

    return AuthTokenResponse(
        access_token=access_token,
        token_type="bearer",
        user=UserResponse.model_validate(new_user)
    )


@router.post("/login", response_model=AuthTokenResponse, status_code=status.HTTP_200_OK)
def login(
    payload: UserLoginRequest,
    db: Session = Depends(get_db)
):
    """
    Authenticates existing user with email and password, returning an access token.
    Generic error detail prevents credential enumeration.
    """
    normalized_email = payload.email.strip().lower()

    user = db.query(User).filter(
        User.email == normalized_email,
        User.deleted_at == None
    ).first()

    if not user or not verify_password(payload.password, user.password_hash):
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Invalid email address or password.",
            headers={"WWW-Authenticate": "Bearer"},
        )

    # Issue JWT token
    access_token = create_access_token(user_id=user.id)

    return AuthTokenResponse(
        access_token=access_token,
        token_type="bearer",
        user=UserResponse.model_validate(user)
    )


@router.get("/me", response_model=UserResponse, status_code=status.HTTP_200_OK)
def get_me(
    current_user: User = Depends(get_current_user)
):
    """
    Returns the authenticated user's profile details.
    """
    return UserResponse.model_validate(current_user)
