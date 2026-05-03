import asyncio
import logging
from datetime import datetime, timezone, timedelta
from fastapi import Depends, HTTPException
from fastapi.security import OAuth2PasswordBearer
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy import select
from app.core.database import get_db
from app.core.config import settings
from app.core.security import verify_password, get_password_hash, create_access_token, create_refresh_token, decode_token
from app.repositories.usuario_repository import UsuarioRepository
from app.domain.models import Usuario, PasswordResetToken
from app.domain.schemas import LoginRequest, TokenResponse, UsuarioResponse, PasswordResetRequest, PasswordResetConfirm, MessageResponse, UsuarioCreate
from app.services.mail_service import send_password_reset_email

oauth2_scheme = OAuth2PasswordBearer(tokenUrl="/api/v1/auth/login")
logger = logging.getLogger(__name__)

class AuthService:
    def __init__(self, db: AsyncSession):
        self.repo = UsuarioRepository(db)
        self.db = db

    async def login(self, data: LoginRequest) -> TokenResponse:
        user = await self.repo.get_by_email(data.email)
        if not user or not verify_password(data.password, user.password_hash):
            raise HTTPException(status_code=401, detail="Credenciales invalidas")
        if not user.is_active:
            raise HTTPException(status_code=403, detail="Usuario desactivado")
        access = create_access_token(str(user.id), user.role.value)
        refresh = create_refresh_token(str(user.id))
        return TokenResponse(access_token=access, refresh_token=refresh, token_type="bearer", expires_in=settings.ACCESS_TOKEN_EXPIRE_MINUTES * 60, user=UsuarioResponse.model_validate(user))

    async def register(self, data: UsuarioCreate) -> UsuarioResponse:
        existing = await self.repo.get_by_email(data.email)
        if existing:
            raise HTTPException(status_code=409, detail="Email ya registrado")
        pwd_hash = get_password_hash(data.password)
        user = await self.repo.create(ci=data.ci, nombre=data.nombre, apellido=data.apellido, email=data.email, password_hash=pwd_hash, celular=data.celular, departamento=data.departamento, role=data.role)
        return UsuarioResponse.model_validate(user)

    async def get_current_user(self, token: str = Depends(oauth2_scheme)) -> Usuario:
        payload = decode_token(token)
        user = await self.repo.get(payload.sub)
        if not user or not user.is_active:
            raise HTTPException(status_code=401, detail="Usuario no encontrado")
        return user

    async def request_password_reset(self, data: PasswordResetRequest) -> MessageResponse:
        user = await self.repo.get_by_email(data.email)
        if not user:
            return MessageResponse(message="Si el email existe, recibira instrucciones")
        token = create_password_reset_token(data.email)
        payload = decode_token(token)
        now = datetime.now(timezone.utc)
        result = await self.db.execute(select(PasswordResetToken).where(PasswordResetToken.user_id == user.id, PasswordResetToken.is_used == False))
        for t in result.scalars().all():
            t.is_used = True; t.used_at = now
        self.db.add(PasswordResetToken(user_id=user.id, token_jti=payload.jti, expires_at=now + timedelta(minutes=settings.PASSWORD_RESET_EXPIRE_MINUTES)))
        await self.db.flush()
        try:
            await asyncio.to_thread(send_password_reset_email, user.email, token)
        except Exception:
            logger.exception("Fallo el envío del correo de recuperación para %s", user.email)
        return MessageResponse(message="Si el email existe, recibira instrucciones")

    async def confirm_password_reset(self, data: PasswordResetConfirm) -> MessageResponse:
        payload = decode_token(data.token)
        if payload.role != "password_reset":
            raise HTTPException(status_code=400, detail="Token invalido o expirado")
        user = await self.repo.get_by_email(payload.sub)
        if not user:
            raise HTTPException(status_code=404, detail="Usuario no encontrado")
        result = await self.db.execute(select(PasswordResetToken).where(PasswordResetToken.user_id == user.id, PasswordResetToken.token_jti == payload.jti))
        record = result.scalar_one_or_none()
        now = datetime.now(timezone.utc)
        if not record or record.is_used or record.expires_at < now:
            raise HTTPException(status_code=400, detail="Token invalido o expirado")
        new_hash = get_password_hash(data.new_password)
        await self.repo.update(str(user.id), password_hash=new_hash)
        record.is_used = True; record.used_at = now
        return MessageResponse(message="Contrasena actualizada exitosamente")

def create_password_reset_token(email: str) -> str:
    return create_access_token(email, "password_reset", timedelta(minutes=settings.PASSWORD_RESET_EXPIRE_MINUTES))

async def get_auth_service(db=Depends(get_db)) -> AuthService:
    return AuthService(db)

async def get_current_user(token=Depends(oauth2_scheme), db=Depends(get_db)) -> Usuario:
    service = AuthService(db)
    return await service.get_current_user(token)
