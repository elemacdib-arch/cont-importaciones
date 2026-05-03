from fastapi import APIRouter, Depends
from app.services.auth_service import AuthService, get_auth_service, get_current_user
from app.domain.models import Usuario
from app.domain.schemas import (
    LoginRequest, TokenResponse, UsuarioCreate, UsuarioResponse,
    PasswordResetRequest, PasswordResetConfirm, MessageResponse,
)

router = APIRouter(prefix="/auth", tags=["Auth"])

@router.post("/login", response_model=TokenResponse)
async def login(data: LoginRequest, service: AuthService = Depends(get_auth_service)):
    return await service.login(data)

@router.post("/register", response_model=UsuarioResponse)
async def register(data: UsuarioCreate, service: AuthService = Depends(get_auth_service)):
    return await service.register(data)

@router.get("/me", response_model=UsuarioResponse)
async def get_me(user: Usuario = Depends(get_current_user)):
    return UsuarioResponse.model_validate(user)

@router.post("/password-reset", response_model=MessageResponse)
async def password_reset(data: PasswordResetRequest, service: AuthService = Depends(get_auth_service)):
    return await service.request_password_reset(data)

@router.post("/password-reset/confirm", response_model=MessageResponse)
async def password_reset_confirm(data: PasswordResetConfirm, service: AuthService = Depends(get_auth_service)):
    return await service.confirm_password_reset(data)
