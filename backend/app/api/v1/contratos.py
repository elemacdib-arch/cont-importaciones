from typing import Optional
from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy import select, func, desc
from app.core.database import get_db
from app.domain.models import Contrato, Usuario, UserRole
from app.domain.schemas import ContratoCreate, ContratoUpdate, ContratoResponse, PaginatedContratos, MessageResponse
from app.services.auth_service import get_current_user
from datetime import datetime, timezone

router = APIRouter(prefix="/contratos", tags=["Contratos"])

def require_staff(current_user: Usuario = Depends(get_current_user)) -> Usuario:
    if current_user.role not in (UserRole.ADMIN, UserRole.AGENTE):
        raise HTTPException(status_code=403, detail="No autorizado")
    return current_user

async def generar_nro_contrato(db, cliente_id):
    result = await db.execute(select(func.count()).select_from(Contrato).where(Contrato.cliente_id == cliente_id))
    count = result.scalar() or 0
    return f"CONT-{cliente_id[:8].upper()}-{(count + 1):04d}"

@router.get("/", response_model=PaginatedContratos)
async def list_contratos(
    page: int = 1,
    page_size: int = 20,
    cliente_id: Optional[str] = None,
    estado: Optional[str] = None,
    db: AsyncSession = Depends(get_db),
    current_user: Usuario = Depends(get_current_user),
):
    effective_cliente_id = str(current_user.id) if current_user.role == UserRole.CLIENTE else cliente_id
    q = select(Contrato)
    count_q = select(func.count()).select_from(Contrato)
    if effective_cliente_id:
        q = q.where(Contrato.cliente_id == effective_cliente_id)
        count_q = count_q.where(Contrato.cliente_id == effective_cliente_id)
    if estado:
        q = q.where(Contrato.estado == estado)
        count_q = count_q.where(Contrato.estado == estado)
    total = (await db.execute(count_q)).scalar() or 0
    q = q.order_by(desc(Contrato.fecha)).offset((page-1)*page_size).limit(page_size)
    result = await db.execute(q)
    items = result.scalars().all()
    total_pages = max(1, (total + page_size - 1) // page_size)
    return PaginatedContratos(items=[ContratoResponse.model_validate(c) for c in items], total=total, page=page, page_size=page_size, total_pages=total_pages)

@router.get("/{contrato_id}", response_model=ContratoResponse)
async def get_contrato(
    contrato_id: str,
    db: AsyncSession = Depends(get_db),
    current_user: Usuario = Depends(get_current_user),
):
    result = await db.execute(select(Contrato).where(Contrato.id == contrato_id))
    c = result.scalar_one_or_none()
    if not c:
        raise HTTPException(status_code=404, detail="Contrato no encontrado")
    if current_user.role == UserRole.CLIENTE and str(c.cliente_id) != str(current_user.id):
        raise HTTPException(status_code=403, detail="No autorizado")
    return ContratoResponse.model_validate(c)

@router.post("/", response_model=ContratoResponse, status_code=201)
async def create_contrato(data: ContratoCreate, db: AsyncSession = Depends(get_db), _: Usuario = Depends(require_staff)):
    result = await db.execute(select(Usuario).where(Usuario.id == data.cliente_id))
    if not result.scalar_one_or_none():
        raise HTTPException(status_code=404, detail="Cliente no encontrado")
    nro = await generar_nro_contrato(db, data.cliente_id)
    c = Contrato(nro_contrato=nro, cliente_id=data.cliente_id, monto_total=data.monto_total, descripcion=data.descripcion, estado=data.estado or "Pendiente", fecha=data.fecha or datetime.now(timezone.utc), observaciones=data.observaciones)
    db.add(c)
    await db.flush()
    await db.refresh(c)
    return ContratoResponse.model_validate(c)

@router.patch("/{contrato_id}", response_model=ContratoResponse)
async def update_contrato(contrato_id: str, data: ContratoUpdate, db: AsyncSession = Depends(get_db), _: Usuario = Depends(require_staff)):
    result = await db.execute(select(Contrato).where(Contrato.id == contrato_id))
    c = result.scalar_one_or_none()
    if not c:
        raise HTTPException(status_code=404, detail="Contrato no encontrado")
    update_data = data.model_dump(exclude_unset=True)
    for key, value in update_data.items():
        if hasattr(c, key):
            setattr(c, key, value)
    await db.flush()
    await db.refresh(c)
    return ContratoResponse.model_validate(c)

@router.delete("/{contrato_id}", response_model=MessageResponse)
async def delete_contrato(contrato_id: str, db: AsyncSession = Depends(get_db), _: Usuario = Depends(require_staff)):
    result = await db.execute(select(Contrato).where(Contrato.id == contrato_id))
    c = result.scalar_one_or_none()
    if not c:
        raise HTTPException(status_code=404, detail="Contrato no encontrado")
    await db.delete(c)
    return MessageResponse(message="Contrato eliminado", success=True)
