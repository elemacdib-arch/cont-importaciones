from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy import select, func
from app.core.database import get_db
from app.domain.models import Usuario, Producto, Contrato, Pago, Contenedor, Tracking, UserRole
from app.services.auth_service import get_current_user

router = APIRouter(prefix="/reportes", tags=["Reportes"])

def require_not_agente(current_user: Usuario = Depends(get_current_user)) -> Usuario:
    if current_user.role == UserRole.AGENTE:
        raise HTTPException(status_code=403, detail="No autorizado")
    return current_user

@router.get("/dashboard")
async def dashboard_report(db: AsyncSession = Depends(get_db), _: Usuario = Depends(require_not_agente)):
    # Clientes totales
    total_clientes = (await db.execute(select(func.count()).select_from(Usuario).where(Usuario.role == "CLIENTE"))).scalar() or 0
    
    # Productos totales
    total_productos = (await db.execute(select(func.count()).select_from(Producto).where(Producto.is_deleted == False))).scalar() or 0
    
    # Contratos activos
    total_contratos = (await db.execute(select(func.count()).select_from(Contrato))).scalar() or 0
    
    # Monto total contratos
    monto_total = (await db.execute(select(func.sum(Contrato.monto_total)))).scalar() or 0
    
    # Total pagos
    total_pagos = (await db.execute(select(func.sum(Pago.monto)))).scalar() or 0
    
    # Pendiente de pago
    pendiente = float(monto_total) - float(total_pagos)
    
    # Contenedores activos
    total_contenedores = (await db.execute(select(func.count()).select_from(Contenedor))).scalar() or 0
    
    # Clientes por departamento
    dep_result = await db.execute(
        select(Usuario.departamento, func.count()).where(Usuario.role == "CLIENTE").group_by(Usuario.departamento)
    )
    clientes_depto = [{"departamento": r[0] or "Sin asignar", "cantidad": r[1]} for r in dep_result]
    
    # Productos por estado de tracking (ultimo estado de cada cliente)
    track_result = await db.execute(
        select(Tracking.estado, func.count()).group_by(Tracking.estado)
    )
    productos_estado = [{"estado": r[0], "cantidad": r[1]} for r in track_result]
    
    return {
        "total_clientes": total_clientes,
        "total_productos": total_productos,
        "total_contratos": total_contratos,
        "monto_total_contratos": float(monto_total),
        "total_pagos": float(total_pagos),
        "pendiente_pago": float(pendiente),
        "total_contenedores": total_contenedores,
        "clientes_por_departamento": clientes_depto,
        "productos_por_estado": productos_estado
    }
