"""Utilidades para mantener contenedores coherentes con productos."""
from __future__ import annotations

from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy import select, func
from app.domain.models import Contenedor, ContenedorDetalle, Producto

# Capacidad máxima por contenedor (regla de negocio).
PESO_MAX_CONTENEDOR_KG = 60000.0
VOL_MAX_CONTENEDOR_M3 = 68.0

DEPARTAMENTOS_MAP = {
    "La Paz": "LP",
    "Cochabamba": "CB",
    "Santa Cruz": "SC",
    "Oruro": "OR",
    "Potosi": "PT",
    "Tarija": "TJ",
    "Beni": "BN",
    "Pando": "PA",
    "Chuquisaca": "CH",
}


def peso_volumen_producto(producto: Producto) -> tuple[float, float]:
    """Peso y volumen total del ítem (peso/volumen unitario × cantidad)."""
    peso = (producto.peso or 0) * (producto.cantidad or 1)
    vol = (producto.volumen or 0) * (producto.cantidad or 1)
    return float(peso), float(vol)


async def sumar_ocupacion_contenedor(db: AsyncSession, contenedor_id) -> tuple[float, float]:
    """Suma peso y volumen ya ocupados por productos activos en el contenedor."""
    det_result = await db.execute(
        select(Producto)
        .join(ContenedorDetalle, ContenedorDetalle.producto_id == Producto.id)
        .where(ContenedorDetalle.contenedor_id == contenedor_id, Producto.is_deleted == False)
    )
    peso_t = 0.0
    vol_t = 0.0
    for pr in det_result.scalars().all():
        pw, vw = peso_volumen_producto(pr)
        peso_t += pw
        vol_t += vw
    return peso_t, vol_t


async def siguiente_numero_contenedor(db: AsyncSession, departamento: str) -> int:
    r = await db.execute(select(func.max(Contenedor.numero)).where(Contenedor.departamento == departamento))
    m = r.scalar()
    return (m or 0) + 1


async def crear_contenedor_vacio(db: AsyncSession, departamento: str) -> Contenedor:
    """Crea un nuevo contenedor en el departamento con el siguiente número correlativo."""
    nuevo_num = await siguiente_numero_contenedor(db, departamento)
    cod_pref = DEPARTAMENTOS_MAP.get(departamento, "XX")
    c = Contenedor(
        codigo=f"CONT-{cod_pref}-{nuevo_num:03d}",
        departamento=departamento,
        numero=nuevo_num,
        peso_maximo=PESO_MAX_CONTENEDOR_KG,
        volumen_maximo=VOL_MAX_CONTENEDOR_M3,
    )
    db.add(c)
    await db.flush()
    await db.refresh(c)
    return c


def cabe_en_contenedor(peso_ocup: float, vol_ocup: float, peso_add: float, vol_add: float) -> bool:
    """True si al sumar el producto no se supera ningún límite."""
    return (
        peso_ocup + peso_add <= PESO_MAX_CONTENEDOR_KG + 1e-6
        and vol_ocup + vol_add <= VOL_MAX_CONTENEDOR_M3 + 1e-6
    )


async def elegir_contenedor_para_producto(
    db: AsyncSession,
    departamento: str,
    peso_prod: float,
    vol_prod: float,
) -> Contenedor:
    """
    Devuelve el contenedor donde debe ir el producto:
    - Usa el último contenedor del departamento si cabe la carga acumulada + este producto.
    - Si no cabe (o un solo producto ya supera el máximo), crea un contenedor nuevo y el producto va ahí.
    - Si no hay contenedores, crea el primero.
    """
    cont_result = await db.execute(
        select(Contenedor)
        .where(Contenedor.departamento == departamento, Contenedor.activo == True)
        .order_by(Contenedor.numero.desc())
        .limit(1)
    )
    ultimo = cont_result.scalar_one_or_none()

    if not ultimo:
        return await crear_contenedor_vacio(db, departamento)

    peso_occ, vol_occ = await sumar_ocupacion_contenedor(db, ultimo.id)

    if cabe_en_contenedor(peso_occ, vol_occ, peso_prod, vol_prod):
        return ultimo

    # No cabe en el último: nuevo contenedor y este producto se asigna solo ahí (sigue el llenado en siguientes llamadas).
    return await crear_contenedor_vacio(db, departamento)


async def purge_empty_containers_departamento(db: AsyncSession, departamento: str) -> None:
    """Elimina todos los contenedores del departamento que no tienen ningún producto asignado."""
    result = await db.execute(
        select(Contenedor)
        .where(Contenedor.departamento == departamento)
        .order_by(Contenedor.numero.desc())
    )
    for cont in result.scalars().all():
        n = (
            await db.execute(
                select(func.count()).select_from(ContenedorDetalle).where(ContenedorDetalle.contenedor_id == cont.id)
            )
        ).scalar() or 0
        if n == 0:
            await db.delete(cont)


async def quitar_producto_de_contenedores(db: AsyncSession, producto_id) -> None:
    """
    Elimina filas contenedor_detalle para un producto (p. ej. tras borrado lógico)
    y purga contenedores vacíos por departamento afectado.
    """
    det_result = await db.execute(select(ContenedorDetalle).where(ContenedorDetalle.producto_id == producto_id))
    detalles = det_result.scalars().all()
    if not detalles:
        return

    departamentos = set()
    for det in detalles:
        cr = await db.execute(select(Contenedor).where(Contenedor.id == det.contenedor_id))
        cont = cr.scalar_one_or_none()
        if cont:
            departamentos.add(cont.departamento)
        await db.delete(det)

    await db.flush()

    for dep in departamentos:
        await purge_empty_containers_departamento(db, dep)
