from typing import Optional

from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy import select, func

from app.core.database import get_db
from app.domain.models import Contenedor, ContenedorDetalle, Producto, Usuario, UserRole
from app.domain.schemas import MessageResponse, PaginatedContenedores
from app.services.auth_service import get_current_user
from app.services.contenedor_utils import (
    DEPARTAMENTOS_MAP,
    PESO_MAX_CONTENEDOR_KG,
    VOL_MAX_CONTENEDOR_M3,
    elegir_contenedor_para_producto,
    peso_volumen_producto,
    purge_empty_containers_departamento,
)
from pydantic import BaseModel

router = APIRouter(prefix="/contenedores", tags=["Contenedores"])


def require_admin(current_user: Usuario = Depends(get_current_user)) -> Usuario:
    if current_user.role != UserRole.ADMIN:
        raise HTTPException(status_code=403, detail="No autorizado")
    return current_user


class AsignarRequest(BaseModel):
    producto_id: str


@router.get("/", response_model=PaginatedContenedores)
async def list_contenedores(
    page: int = 1,
    page_size: int = 50,
    departamento: Optional[str] = None,
    db: AsyncSession = Depends(get_db),
    _: Usuario = Depends(require_admin),
):
    q = select(Contenedor)
    count_q = select(func.count()).select_from(Contenedor)
    if departamento:
        q = q.where(Contenedor.departamento == departamento)
        count_q = select(func.count()).select_from(Contenedor).where(Contenedor.departamento == departamento)
    total = (await db.execute(count_q)).scalar() or 0
    q = q.order_by(Contenedor.departamento, Contenedor.numero.asc()).offset((page - 1) * page_size).limit(page_size)
    result = await db.execute(q)
    items = result.scalars().all()

    contenedores_list = []
    for c in items:
        det_result = await db.execute(
            select(Producto)
            .join(ContenedorDetalle, ContenedorDetalle.producto_id == Producto.id)
            .where(
                ContenedorDetalle.contenedor_id == c.id,
                Producto.is_deleted == False,
            )
        )
        productos = []
        clientes_ids = set()
        peso_total = 0.0
        vol_total = 0.0
        for prod_full in det_result.scalars().all():
            productos.append({
                "id": str(prod_full.id),
                "producto_id": str(prod_full.id),
                "codigo": prod_full.codigo,
                "descripcion": prod_full.descripcion,
                "peso": prod_full.peso,
                "volumen": prod_full.volumen,
                "cantidad": prod_full.cantidad,
                "cliente_id": str(prod_full.cliente_id),
            })
            pw, vw = peso_volumen_producto(prod_full)
            peso_total += pw
            vol_total += vw

        contenedores_list.append({
            "id": str(c.id),
            "codigo": c.codigo,
            "departamento": c.departamento,
            "peso_actual": peso_total,
            "volumen_actual": vol_total,
            "peso_maximo": PESO_MAX_CONTENEDOR_KG,
            "volumen_maximo": VOL_MAX_CONTENEDOR_M3,
            "activo": c.activo,
            "numero": c.numero,
            "created_at": c.created_at,
            "productos": productos,
            "clientes_ids": list(clientes_ids),
        })

    total_pages = max(1, (total + page_size - 1) // page_size)
    return PaginatedContenedores(items=contenedores_list, total=total, page=page, page_size=page_size, total_pages=total_pages)


@router.post("/inicializar")
async def inicializar_contenedores(db: AsyncSession = Depends(get_db), _: Usuario = Depends(require_admin)):
    result = await db.execute(select(func.count()).select_from(Contenedor))
    if result.scalar() > 0:
        return MessageResponse(message="Contenedores ya existen", success=True)
    for dep, cod in DEPARTAMENTOS_MAP.items():
        c = Contenedor(
            codigo=f"CONT-{cod}-001",
            departamento=dep,
            numero=1,
            peso_maximo=PESO_MAX_CONTENEDOR_KG,
            volumen_maximo=VOL_MAX_CONTENEDOR_M3,
        )
        db.add(c)
    await db.flush()
    return MessageResponse(message="9 contenedores creados exitosamente", success=True)


@router.post("/asignar", response_model=MessageResponse)
async def asignar_producto(data: AsignarRequest, db: AsyncSession = Depends(get_db), _: Usuario = Depends(require_admin)):
    producto_id = data.producto_id
    result = await db.execute(select(Producto).where(Producto.id == producto_id, Producto.is_deleted == False))
    producto = result.scalar_one_or_none()
    if not producto:
        raise HTTPException(status_code=404, detail="Producto no encontrado")

    det_result = await db.execute(select(ContenedorDetalle).where(ContenedorDetalle.producto_id == producto.id))
    if det_result.scalar_one_or_none():
        return MessageResponse(message="Producto ya asignado a un contenedor", success=True)

    cliente_result = await db.execute(select(Usuario).where(Usuario.id == producto.cliente_id))
    cliente = cliente_result.scalar_one_or_none()
    if not cliente or not cliente.departamento:
        raise HTTPException(status_code=400, detail="Cliente no tiene departamento asignado")

    depto = cliente.departamento
    peso_prod, vol_prod = peso_volumen_producto(producto)

    contenedor = await elegir_contenedor_para_producto(db, depto, peso_prod, vol_prod)
    db.add(ContenedorDetalle(contenedor_id=contenedor.id, producto_id=producto.id))
    await db.flush()

    await purge_empty_containers_departamento(db, depto)
    await db.flush()

    return MessageResponse(message=f"Producto asignado a {contenedor.codigo}", success=True)


@router.post("/asignar-masivo", response_model=MessageResponse)
async def asignar_productos_masivo(db: AsyncSession = Depends(get_db), _: Usuario = Depends(require_admin)):
    subq = select(ContenedorDetalle.producto_id)
    result = await db.execute(
        select(Producto).where(Producto.is_deleted == False, Producto.id.not_in(subq))
    )
    productos = result.scalars().all()
    count = 0
    departamentos_afectados = set()

    for p in productos:
        try:
            cliente_result = await db.execute(select(Usuario).where(Usuario.id == p.cliente_id))
            cliente = cliente_result.scalar_one_or_none()
            if not cliente or not cliente.departamento:
                continue

            depto = cliente.departamento
            peso_prod, vol_prod = peso_volumen_producto(p)

            contenedor = await elegir_contenedor_para_producto(db, depto, peso_prod, vol_prod)
            db.add(ContenedorDetalle(contenedor_id=contenedor.id, producto_id=p.id))
            await db.flush()

            departamentos_afectados.add(depto)
            count += 1
        except Exception:
            continue

    for dep in departamentos_afectados:
        await purge_empty_containers_departamento(db, dep)
    await db.flush()

    return MessageResponse(message=f"{count} productos asignados a contenedores", success=True)


@router.post("/desasignar", response_model=MessageResponse)
async def desasignar_producto(data: AsignarRequest, db: AsyncSession = Depends(get_db), _: Usuario = Depends(require_admin)):
    """Desasigna un producto y elimina contenedores sin productos."""
    producto_id = data.producto_id
    det_result = await db.execute(select(ContenedorDetalle).where(ContenedorDetalle.producto_id == producto_id))
    detalle = det_result.scalar_one_or_none()
    if not detalle:
        raise HTTPException(status_code=404, detail="Producto no asignado a ningun contenedor")
    cont_result = await db.execute(select(Contenedor).where(Contenedor.id == detalle.contenedor_id))
    contenedor = cont_result.scalar_one_or_none()
    departamento = contenedor.departamento if contenedor else None
    codigo_prev = contenedor.codigo if contenedor else ""

    await db.delete(detalle)
    await db.flush()

    if departamento:
        await purge_empty_containers_departamento(db, departamento)
        await db.flush()

    return MessageResponse(
        message="Producto desasignado; se eliminaron contenedores sin productos" + (f" ({codigo_prev})" if codigo_prev else ""),
        success=True,
    )
