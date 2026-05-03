from fastapi import APIRouter, Depends
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy import select, func
from app.core.database import get_db
from app.domain.models import Usuario, Contenedor, Pago, Producto, UserRole

router = APIRouter(prefix="/dashboard", tags=["Dashboard"])

@router.get("/stats")
async def get_stats(db: AsyncSession = Depends(get_db)):
    clientes = await db.execute(select(func.count()).select_from(Usuario).where(Usuario.role == UserRole.CLIENTE, Usuario.is_active == True))
    agentes = await db.execute(select(func.count()).select_from(Usuario).where(Usuario.role == UserRole.AGENTE, Usuario.is_active == True))
    cont_activos = await db.execute(select(func.count()).select_from(Contenedor).where(Contenedor.activo == True))
    productos = await db.execute(select(func.count()).select_from(Producto).where(Producto.is_deleted == False))
    ingresos = await db.execute(select(func.coalesce(func.sum(Pago.monto), 0)).select_from(Pago))
    return {
        "total_clientes": clientes.scalar() or 0,
        "total_agentes": agentes.scalar() or 0,
        "contenedores_activos": cont_activos.scalar() or 0,
        "pagos_pendientes": 0,
        "productos_registrados": productos.scalar() or 0,
        "total_ingresos": float(ingresos.scalar() or 0),
    }
