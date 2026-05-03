from typing import Optional
from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy import select, func, desc
from app.core.database import get_db
from app.domain.models import Pago, Contrato, Usuario, UserRole
from app.services.auth_service import get_current_user
from app.domain.schemas import PagoCreate, PagoUpdate, PagoResponse, PaginatedPagos, MessageResponse
from datetime import datetime, timezone

router = APIRouter(prefix="/pagos", tags=["Pagos"])

async def generar_nro_pago(db: AsyncSession, contrato_id: str) -> str:
    result = await db.execute(
        select(func.count()).select_from(Pago).where(Pago.contrato_id == contrato_id)
    )
    count = result.scalar() or 0
    return f"PAG-{contrato_id[:6].upper()}-{(count + 1):03d}"

@router.get("/{pago_id}", response_model=PagoResponse)
async def get_pago(
    pago_id: str,
    db: AsyncSession = Depends(get_db),
    current_user: Usuario = Depends(get_current_user),
):
    result = await db.execute(select(Pago).where(Pago.id == pago_id))
    p = result.scalar_one_or_none()
    if not p:
        raise HTTPException(status_code=404, detail="Pago no encontrado")
    # Si es cliente, solo puede ver sus propios pagos
    if current_user.role == UserRole.CLIENTE and str(p.cliente_id) != str(current_user.id):
        raise HTTPException(status_code=403, detail="No autorizado")
    return PagoResponse.model_validate(p)

@router.post("/", response_model=PagoResponse, status_code=201)
async def create_pago(
    data: PagoCreate,
    db: AsyncSession = Depends(get_db),
    current_user: Usuario = Depends(get_current_user),
):
    # Solo admin/agente pueden crear pagos
    if current_user.role not in (UserRole.ADMIN, UserRole.AGENTE):
        raise HTTPException(status_code=403, detail="No autorizado")
    # Validar cliente
    result = await db.execute(select(Usuario).where(Usuario.id == data.cliente_id))
    if not result.scalar_one_or_none():
        raise HTTPException(status_code=404, detail="Cliente no encontrado")
    
    # Validar contrato si existe
    if data.contrato_id:
        result = await db.execute(select(Contrato).where(Contrato.id == data.contrato_id))
        if not result.scalar_one_or_none():
            raise HTTPException(status_code=404, detail="Contrato no encontrado")
    
    nro = await generar_nro_pago(db, data.contrato_id or data.cliente_id)
    p = Pago(
        nro_pago=nro,
        cliente_id=data.cliente_id,
        contrato_id=data.contrato_id,
        monto=data.monto,
        fecha=data.fecha or datetime.now(timezone.utc),
        observaciones=data.observaciones
    )
    db.add(p)
    await db.flush()
    await db.refresh(p)
    return PagoResponse.model_validate(p)

@router.patch("/{pago_id}", response_model=PagoResponse)
async def update_pago(
    pago_id: str,
    data: PagoUpdate,
    db: AsyncSession = Depends(get_db),
    current_user: Usuario = Depends(get_current_user),
):
    # Solo admin/agente pueden actualizar pagos
    if current_user.role not in (UserRole.ADMIN, UserRole.AGENTE):
        raise HTTPException(status_code=403, detail="No autorizado")
    result = await db.execute(select(Pago).where(Pago.id == pago_id))
    p = result.scalar_one_or_none()
    if not p:
        raise HTTPException(status_code=404, detail="Pago no encontrado")
    update_data = data.model_dump(exclude_unset=True)
    for key, value in update_data.items():
        if hasattr(p, key):
            setattr(p, key, value)
    await db.flush()
    await db.refresh(p)
    return PagoResponse.model_validate(p)

@router.delete("/{pago_id}", response_model=MessageResponse)
async def delete_pago(
    pago_id: str,
    db: AsyncSession = Depends(get_db),
    current_user: Usuario = Depends(get_current_user),
):
    # Solo admin/agente pueden eliminar pagos
    if current_user.role not in (UserRole.ADMIN, UserRole.AGENTE):
        raise HTTPException(status_code=403, detail="No autorizado")
    result = await db.execute(select(Pago).where(Pago.id == pago_id))
    p = result.scalar_one_or_none()
    if not p:
        raise HTTPException(status_code=404, detail="Pago no encontrado")
    await db.delete(p)
    return MessageResponse(message="Pago eliminado", success=True)

@router.get("/", response_model=PaginatedPagos)
async def list_pagos(
    page: int = 1, page_size: int = 20,
    cliente_id: Optional[str] = None,
    contrato_id: Optional[str] = None,
    db: AsyncSession = Depends(get_db),
    current_user: Usuario = Depends(get_current_user),
):
    q = select(Pago)
    count_q = select(func.count()).select_from(Pago)

    # Si es cliente, solo ve sus propios pagos
    effective_cliente_id = str(current_user.id) if current_user.role == UserRole.CLIENTE else cliente_id

    if effective_cliente_id:
        q = q.where(Pago.cliente_id == effective_cliente_id)
        count_q = select(func.count()).select_from(Pago).where(Pago.cliente_id == effective_cliente_id)
    if contrato_id:
        q = q.where(Pago.contrato_id == contrato_id)
        count_q = select(func.count()).select_from(Pago).where(Pago.contrato_id == contrato_id)
    total = (await db.execute(count_q)).scalar() or 0
    q = q.order_by(desc(Pago.fecha)).offset((page-1)*page_size).limit(page_size)
    result = await db.execute(q)
    items = result.scalars().all()
    total_pages = max(1, (total + page_size - 1) // page_size)
    return PaginatedPagos(items=[PagoResponse.model_validate(p) for p in items], total=total, page=page, page_size=page_size, total_pages=total_pages)

