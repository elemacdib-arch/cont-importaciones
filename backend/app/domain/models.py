"""SQLAlchemy models for CONT - Sistema de Importaciones."""
import uuid
from datetime import datetime, timezone
from sqlalchemy import (
    Column, String, Integer, Boolean, DateTime, Text, Enum,
    ForeignKey, Float, UniqueConstraint, Numeric
)
from sqlalchemy.dialects.postgresql import UUID
from sqlalchemy.orm import relationship
import enum
from app.core.database import Base

def gen_uuid():
    return uuid.uuid4()

def utcnow():
    return datetime.now(timezone.utc)

class UserRole(str, enum.Enum):
    ADMIN = "admin"
    AGENTE = "agente"
    CLIENTE = "cliente"

class EstadoTracking(str, enum.Enum):
    RECIBIDO = "Pedido recibido"
    SALIO_USA = "Salio de Estados Unidos"
    EN_TRANSITO = "En transito"
    LLEGO_CHILE = "Llego a Chile"
    ADUANA = "En aduana"
    CAMINO_BOLIVIA = "En camino a Bolivia"
    ENTREGADO = "Entregado"

class Usuario(Base):
    __tablename__ = "usuarios"
    id = Column(UUID(as_uuid=True), primary_key=True, default=gen_uuid)
    ci = Column(String(20), unique=True, nullable=True, index=True)
    nombre = Column(String(100), nullable=False)
    apellido = Column(String(100), nullable=False)
    email = Column(String(255), unique=True, nullable=False, index=True)
    password_hash = Column(String(255), nullable=False)
    celular = Column(String(30), nullable=True)
    departamento = Column(String(50), nullable=True)
    role = Column(Enum(UserRole), nullable=False, default=UserRole.CLIENTE)
    is_active = Column(Boolean, default=True, nullable=False)
    created_at = Column(DateTime(timezone=True), default=utcnow, nullable=False)
    updated_at = Column(DateTime(timezone=True), default=utcnow, onupdate=utcnow, nullable=False)
    contratos = relationship("Contrato", back_populates="cliente")
    productos = relationship("Producto", back_populates="cliente")
    tracking_records = relationship("Tracking", back_populates="cliente")
    pagos = relationship("Pago", back_populates="cliente")
    movimientos = relationship("Movimiento", foreign_keys="[Movimiento.usuario_id]", back_populates="usuario", overlaps="movimientos_cliente")

class Contrato(Base):
    __tablename__ = "contratos"
    id = Column(UUID(as_uuid=True), primary_key=True, default=gen_uuid)
    nro_contrato = Column(String(50), unique=True, nullable=False, index=True)
    cliente_id = Column(UUID(as_uuid=True), ForeignKey("usuarios.id", ondelete="CASCADE"), nullable=False, index=True)
    monto_total = Column(Numeric(12, 2), nullable=False, default=0)
    descripcion = Column(Text, nullable=True)
    estado = Column(String(30), nullable=False, default="Pendiente")
    fecha = Column(DateTime(timezone=True), default=utcnow, nullable=False)
    observaciones = Column(Text, nullable=True)
    created_at = Column(DateTime(timezone=True), default=utcnow, nullable=False)
    updated_at = Column(DateTime(timezone=True), default=utcnow, onupdate=utcnow, nullable=False)
    cliente = relationship("Usuario", back_populates="contratos")

class Pago(Base):
    __tablename__ = "pagos"
    id = Column(UUID(as_uuid=True), primary_key=True, default=gen_uuid)
    nro_pago = Column(String(50), nullable=False)
    cliente_id = Column(UUID(as_uuid=True), ForeignKey("usuarios.id", ondelete="CASCADE"), nullable=False, index=True)
    contrato_id = Column(UUID(as_uuid=True), ForeignKey("contratos.id", ondelete="SET NULL"), nullable=True)
    monto = Column(Numeric(12, 2), nullable=False)
    fecha = Column(DateTime(timezone=True), default=utcnow, nullable=False)
    observaciones = Column(Text, nullable=True)
    created_at = Column(DateTime(timezone=True), default=utcnow, nullable=False)
    cliente = relationship("Usuario", back_populates="pagos")

class Producto(Base):
    __tablename__ = "productos"
    id = Column(UUID(as_uuid=True), primary_key=True, default=gen_uuid)
    codigo = Column(String(50), unique=True, nullable=False, index=True)
    cliente_id = Column(UUID(as_uuid=True), ForeignKey("usuarios.id", ondelete="CASCADE"), nullable=False, index=True)
    descripcion = Column(Text, nullable=False)
    peso = Column(Float, nullable=False, default=0)
    volumen = Column(Float, nullable=False, default=0)
    cantidad = Column(Integer, nullable=False, default=1)
    observaciones = Column(Text, nullable=True)
    created_at = Column(DateTime(timezone=True), default=utcnow, nullable=False)
    updated_at = Column(DateTime(timezone=True), default=utcnow, onupdate=utcnow, nullable=False)
    deleted_at = Column(DateTime(timezone=True), nullable=True)
    is_deleted = Column(Boolean, default=False, nullable=False)
    cliente = relationship("Usuario", back_populates="productos")
    contenedor_detalles = relationship("ContenedorDetalle", back_populates="producto")

class Tracking(Base):
    __tablename__ = "tracking"
    id = Column(UUID(as_uuid=True), primary_key=True, default=gen_uuid)
    cliente_id = Column(UUID(as_uuid=True), ForeignKey("usuarios.id", ondelete="CASCADE"), nullable=False, index=True)
    estado = Column(Enum(EstadoTracking), nullable=False)
    fecha = Column(DateTime(timezone=True), default=utcnow, nullable=False)
    observaciones = Column(Text, nullable=True)
    created_at = Column(DateTime(timezone=True), default=utcnow, nullable=False)
    cliente = relationship("Usuario", back_populates="tracking_records")

class Movimiento(Base):
    __tablename__ = "movimientos"
    id = Column(UUID(as_uuid=True), primary_key=True, default=gen_uuid)
    usuario_id = Column(UUID(as_uuid=True), ForeignKey("usuarios.id", ondelete="CASCADE"), nullable=False, index=True)
    cliente_id = Column(UUID(as_uuid=True), ForeignKey("usuarios.id", ondelete="SET NULL"), nullable=True)
    accion = Column(String(255), nullable=False)
    detalle = Column(Text, nullable=True)
    fecha = Column(DateTime(timezone=True), default=utcnow, nullable=False)
    usuario = relationship("Usuario", foreign_keys=[usuario_id], back_populates="movimientos", overlaps="movimientos_cliente")

class Contenedor(Base):
    __tablename__ = "contenedores"
    id = Column(UUID(as_uuid=True), primary_key=True, default=gen_uuid)
    codigo = Column(String(50), unique=True, nullable=False, index=True)
    departamento = Column(String(50), nullable=False)
    peso_actual = Column(Float, nullable=False, default=0)
    volumen_actual = Column(Float, nullable=False, default=0)
    peso_maximo = Column(Float, nullable=False, default=60000)
    volumen_maximo = Column(Float, nullable=False, default=68.0)
    activo = Column(Boolean, default=True, nullable=False)
    numero = Column(Integer, nullable=False, default=1)
    created_at = Column(DateTime(timezone=True), default=utcnow, nullable=False)
    updated_at = Column(DateTime(timezone=True), default=utcnow, onupdate=utcnow, nullable=False)
    detalles = relationship("ContenedorDetalle", back_populates="contenedor")

class ContenedorDetalle(Base):
    __tablename__ = "contenedor_detalles"
    id = Column(UUID(as_uuid=True), primary_key=True, default=gen_uuid)
    contenedor_id = Column(UUID(as_uuid=True), ForeignKey("contenedores.id", ondelete="CASCADE"), nullable=False, index=True)
    producto_id = Column(UUID(as_uuid=True), ForeignKey("productos.id", ondelete="CASCADE"), nullable=False, index=True)
    created_at = Column(DateTime(timezone=True), default=utcnow, nullable=False)
    contenedor = relationship("Contenedor", back_populates="detalles")
    producto = relationship("Producto", back_populates="contenedor_detalles")
    __table_args__ = (UniqueConstraint("contenedor_id", "producto_id", name="uq_contenedor_producto"),)

class PasswordResetToken(Base):
    __tablename__ = "password_reset_tokens"
    id = Column(UUID(as_uuid=True), primary_key=True, default=gen_uuid)
    user_id = Column(UUID(as_uuid=True), ForeignKey("usuarios.id", ondelete="CASCADE"), nullable=False, index=True)
    token_jti = Column(String(128), nullable=False, unique=True, index=True)
    expires_at = Column(DateTime(timezone=True), nullable=False, index=True)
    used_at = Column(DateTime(timezone=True), nullable=True)
    is_used = Column(Boolean, nullable=False, default=False)
    created_at = Column(DateTime(timezone=True), default=utcnow, nullable=False)
    user = relationship("Usuario")
