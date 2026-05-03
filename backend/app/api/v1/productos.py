from typing import Optional
from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy import select, func, or_
from app.core.database import get_db
from app.domain.models import Producto, Usuario
from app.domain.schemas import ProductoCreate, ProductoUpdate, ProductoResponse, PaginatedProductos, MessageResponse
from app.services.contenedor_utils import quitar_producto_de_contenedores
from datetime import datetime, timezone

router = APIRouter(prefix="/productos", tags=["Productos"])

@router.get("/", response_model=PaginatedProductos)
async def list_productos(
    page: int = 1,
    page_size: int = 20,
    search: Optional[str] = None,
    cliente_id: Optional[str] = None,
    db: AsyncSession = Depends(get_db)
):
    q = select(Producto).where(Producto.is_deleted == False)
    count_q = select(func.count()).select_from(Producto).where(Producto.is_deleted == False)
    if search:
        like = f"%{search}%"
        filtro = or_(Producto.codigo.ilike(like), Producto.descripcion.ilike(like))
        q = q.where(filtro)
        count_q = select(func.count()).select_from(Producto).where(Producto.is_deleted == False, filtro)
    if cliente_id:
        q = q.where(Producto.cliente_id == cliente_id)
        count_q = select(func.count()).select_from(Producto).where(Producto.is_deleted == False, Producto.cliente_id == cliente_id)
    total = (await db.execute(count_q)).scalar() or 0
    q = q.order_by(Producto.created_at.desc()).offset((page-1)*page_size).limit(page_size)
    result = await db.execute(q)
    items = result.scalars().all()
    total_pages = max(1, (total + page_size - 1) // page_size)
    return PaginatedProductos(items=[ProductoResponse.model_validate(p) for p in items], total=total, page=page, page_size=page_size, total_pages=total_pages)

@router.get("/{producto_id}", response_model=ProductoResponse)
async def get_producto(producto_id: str, db: AsyncSession = Depends(get_db)):
    result = await db.execute(select(Producto).where(Producto.id == producto_id, Producto.is_deleted == False))
    p = result.scalar_one_or_none()
    if not p:
        raise HTTPException(status_code=404, detail="Producto no encontrado")
    return ProductoResponse.model_validate(p)

@router.post("/", response_model=ProductoResponse, status_code=201)
async def create_producto(data: ProductoCreate, db: AsyncSession = Depends(get_db)):
    result = await db.execute(select(Usuario).where(Usuario.id == data.cliente_id))
    if not result.scalar_one_or_none():
        raise HTTPException(status_code=404, detail="Cliente no encontrado")
    result = await db.execute(select(Producto).where(Producto.codigo == data.codigo, Producto.is_deleted == False))
    if result.scalar_one_or_none():
        raise HTTPException(status_code=409, detail="Codigo de producto ya existe")
    p = Producto(codigo=data.codigo, cliente_id=data.cliente_id, descripcion=data.descripcion, peso=data.peso, volumen=data.volumen, cantidad=data.cantidad, observaciones=data.observaciones)
    db.add(p)
    await db.flush()
    await db.refresh(p)
    return ProductoResponse.model_validate(p)

@router.patch("/{producto_id}", response_model=ProductoResponse)
async def update_producto(producto_id: str, data: ProductoUpdate, db: AsyncSession = Depends(get_db)):
    result = await db.execute(select(Producto).where(Producto.id == producto_id, Producto.is_deleted == False))
    p = result.scalar_one_or_none()
    if not p:
        raise HTTPException(status_code=404, detail="Producto no encontrado")
    update_data = data.model_dump(exclude_unset=True)
    for key, value in update_data.items():
        if hasattr(p, key):
            setattr(p, key, value)
    return ProductoResponse.model_validate(p)

@router.delete("/{producto_id}", response_model=MessageResponse)
async def delete_producto(producto_id: str, db: AsyncSession = Depends(get_db)):
    result = await db.execute(select(Producto).where(Producto.id == producto_id))
    p = result.scalar_one_or_none()
    if not p:
        raise HTTPException(status_code=404, detail="Producto no encontrado")
    p.is_deleted = True
    p.deleted_at = datetime.now(timezone.utc)
    await quitar_producto_de_contenedores(db, p.id)
    return MessageResponse(message="Producto eliminado", success=True)
