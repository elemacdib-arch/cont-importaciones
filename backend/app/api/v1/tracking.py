from typing import Optional
from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy import select, func
from app.core.database import get_db
from app.domain.models import Tracking, Usuario, UserRole
from app.domain.schemas import TrackingCreate, TrackingResponse, PaginatedTracking, MessageResponse
from app.services.auth_service import get_current_user
from datetime import datetime, timezone

router = APIRouter(prefix="/tracking", tags=["Tracking"])

@router.get("/", response_model=PaginatedTracking)
async def list_tracking(
    page: int = 1, page_size: int = 20,
    cliente_id: Optional[str] = None,
    db: AsyncSession = Depends(get_db),
    current_user: Usuario = Depends(get_current_user),
):
    q = select(Tracking)
    count_q = select(func.count()).select_from(Tracking)
    
    # Si es cliente, solo ve su propio tracking
    effective_cliente_id = str(current_user.id) if current_user.role == UserRole.CLIENTE else cliente_id
    
    if effective_cliente_id:
        q = q.where(Tracking.cliente_id == effective_cliente_id)
        count_q = select(func.count()).select_from(Tracking).where(Tracking.cliente_id == effective_cliente_id)
    total = (await db.execute(count_q)).scalar() or 0
    q = q.order_by(Tracking.fecha.desc()).offset((page-1)*page_size).limit(page_size)
    result = await db.execute(q)
    items = result.scalars().all()
    total_pages = max(1, (total + page_size - 1) // page_size)
    return PaginatedTracking(items=[TrackingResponse.model_validate(t) for t in items], total=total, page=page, page_size=page_size, total_pages=total_pages)

@router.get("/cliente/{cliente_id}", response_model=list[TrackingResponse])
async def get_tracking_cliente(
    cliente_id: str,
    db: AsyncSession = Depends(get_db),
    current_user: Usuario = Depends(get_current_user),
):
    # Si es cliente, solo puede ver su propio tracking
    if current_user.role == UserRole.CLIENTE and str(current_user.id) != cliente_id:
        raise HTTPException(status_code=403, detail="No autorizado")
    result = await db.execute(select(Tracking).where(Tracking.cliente_id == cliente_id).order_by(Tracking.fecha.asc()))
    items = result.scalars().all()
    return [TrackingResponse.model_validate(t) for t in items]

@router.get("/cliente/{cliente_id}/ultimo", response_model=Optional[TrackingResponse])
async def get_ultimo_estado(
    cliente_id: str,
    db: AsyncSession = Depends(get_db),
    current_user: Usuario = Depends(get_current_user),
):
    # Si es cliente, solo puede ver su propio tracking
    if current_user.role == UserRole.CLIENTE and str(current_user.id) != cliente_id:
        raise HTTPException(status_code=403, detail="No autorizado")
    result = await db.execute(select(Tracking).where(Tracking.cliente_id == cliente_id).order_by(Tracking.fecha.desc()).limit(1))
    t = result.scalar_one_or_none()
    if not t:
        return None
    return TrackingResponse.model_validate(t)

@router.post("/", response_model=TrackingResponse, status_code=201)
async def create_tracking(data: TrackingCreate, db: AsyncSession = Depends(get_db)):
    result = await db.execute(select(Usuario).where(Usuario.id == data.cliente_id))
    if not result.scalar_one_or_none():
        raise HTTPException(status_code=404, detail="Cliente no encontrado")
    t = Tracking(cliente_id=data.cliente_id, estado=data.estado, fecha=data.fecha or datetime.now(timezone.utc), observaciones=data.observaciones)
    db.add(t)
    await db.flush()
    await db.refresh(t)
    return TrackingResponse.model_validate(t)
