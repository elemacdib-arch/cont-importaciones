from typing import Optional, List
from datetime import datetime
from uuid import UUID
from pydantic import BaseModel, EmailStr, Field

# --- Auth ---
class LoginRequest(BaseModel):
    email: str
    password: str

class PasswordResetRequest(BaseModel):
    email: str

class PasswordResetConfirm(BaseModel):
    token: str
    new_password: str = Field(min_length=6)

class ForgotPasswordRequest(BaseModel):
    email: str

class ResetPasswordRequest(BaseModel):
    token: str
    password: str

class MessageResponse(BaseModel):
    message: str
    success: bool = True

# --- Usuario ---
class UsuarioBase(BaseModel):
    ci: Optional[str] = None
    nombre: str
    apellido: str
    email: str
    celular: Optional[str] = None
    departamento: Optional[str] = None
    role: str = "cliente"

class UsuarioCreate(UsuarioBase):
    password: str = Field(min_length=6)

class UsuarioUpdate(BaseModel):
    nombre: Optional[str] = None
    apellido: Optional[str] = None
    email: Optional[str] = None
    celular: Optional[str] = None
    departamento: Optional[str] = None
    role: Optional[str] = None
    password: Optional[str] = None
    is_active: Optional[bool] = None

class UsuarioResponse(UsuarioBase):
    id: UUID
    is_active: bool
    created_at: Optional[datetime] = None
    updated_at: Optional[datetime] = None
    class Config:
        from_attributes = True

class PaginatedUsuarios(BaseModel):
    items: List[UsuarioResponse]
    total: int
    page: int
    page_size: int
    total_pages: int

class TokenResponse(BaseModel):
    access_token: str
    refresh_token: str
    token_type: str = "bearer"
    expires_in: int = 1800
    user: Optional[UsuarioResponse] = None

# --- Contenedor ---
class ContenedorResponse(BaseModel):
    id: UUID
    codigo: str
    departamento: str
    peso_actual: float = 0
    volumen_actual: float = 0
    peso_maximo: float = 60.0
    volumen_maximo: float = 68.0
    porcentaje_peso: float = 0
    porcentaje_volumen: float = 0
    activo: bool = True
    created_at: Optional[datetime] = None
    class Config:
        from_attributes = True

# --- Producto ---
class ProductoResponse(BaseModel):
    id: UUID
    codigo: str
    cliente_id: UUID
    descripcion: str
    peso: float
    volumen: float
    cantidad: int
    created_at: Optional[datetime] = None
    class Config:
        from_attributes = True

class ProductoCreate(BaseModel):
    codigo: str
    cliente_id: str
    descripcion: str
    peso: float = 0
    volumen: float = 0
    cantidad: int = 1
    observaciones: Optional[str] = None
class ProductoUpdate(BaseModel):
    codigo: Optional[str] = None
    descripcion: Optional[str] = None
    peso: Optional[float] = None
    volumen: Optional[float] = None
    cantidad: Optional[int] = None
    observaciones: Optional[str] = None

class PaginatedProductos(BaseModel):
    items: List[ProductoResponse]
    total: int
    page: int
    page_size: int
    total_pages: int

# --- Tracking ---
class PagoCreate(BaseModel):
    cliente_id: str
    contrato_id: Optional[str] = None
    monto: float
    fecha: Optional[datetime] = None
    observaciones: Optional[str] = None

class PagoUpdate(BaseModel):
    monto: Optional[float] = None
    observaciones: Optional[str] = None

class PagoResponse(BaseModel):
    id: UUID
    nro_pago: str
    cliente_id: UUID
    contrato_id: Optional[UUID] = None
    monto: float
    fecha: Optional[datetime] = None
    observaciones: Optional[str] = None
    created_at: Optional[datetime] = None
    class Config:
        from_attributes = True

class PaginatedPagos(BaseModel):
    items: List[PagoResponse]
    total: int
    page: int
    page_size: int
    total_pages: int

class ContratoCreate(BaseModel):
    cliente_id: str
    monto_total: float
    descripcion: Optional[str] = None
    estado: Optional[str] = "Pendiente"
    fecha: Optional[datetime] = None
    observaciones: Optional[str] = None

class ContratoUpdate(BaseModel):
    monto_total: Optional[float] = None
    descripcion: Optional[str] = None
    estado: Optional[str] = None
    observaciones: Optional[str] = None

class ContratoResponse(BaseModel):
    id: UUID
    nro_contrato: str
    cliente_id: UUID
    monto_total: float
    descripcion: Optional[str] = None
    estado: str
    fecha: Optional[datetime] = None
    observaciones: Optional[str] = None
    created_at: Optional[datetime] = None
    updated_at: Optional[datetime] = None
    class Config:
        from_attributes = True

class PaginatedContratos(BaseModel):
    items: List[ContratoResponse]
    total: int
    page: int
    page_size: int
    total_pages: int

class TrackingCreate(BaseModel):
    cliente_id: str
    estado: str
    fecha: Optional[datetime] = None
    observaciones: Optional[str] = None

class ContenedorDetalleResponse(BaseModel):
    id: str
    producto_id: str
    codigo: str
    descripcion: str
    peso: float
    volumen: float
    cantidad: int
    cliente_id: str

class ContenedorCompletoResponse(BaseModel):
    id: str
    codigo: str
    departamento: str
    peso_actual: float
    volumen_actual: float
    peso_maximo: float
    volumen_maximo: float
    activo: bool
    numero: int
    created_at: Optional[datetime] = None
    productos: List[ContenedorDetalleResponse] = []
    clientes_ids: List[str] = []

class PaginatedContenedores(BaseModel):
    items: List[ContenedorCompletoResponse]
    total: int
    page: int
    page_size: int
    total_pages: int

class TrackingResponse(BaseModel):
    id: UUID
    cliente_id: UUID
    estado: str
    fecha: Optional[datetime] = None
    observaciones: Optional[str] = None
    class Config:
        from_attributes = True

class PaginatedTracking(BaseModel):
    items: List[TrackingResponse]
    total: int
    page: int
    page_size: int
    total_pages: int

# --- Movimiento ---
class MovimientoResponse(BaseModel):
    id: UUID
    usuario_id: UUID
    cliente_id: Optional[UUID] = None
    accion: str
    detalle: Optional[str] = None
    fecha: Optional[datetime] = None
    class Config:
        from_attributes = True
