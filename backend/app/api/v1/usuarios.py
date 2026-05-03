from typing import Optional
from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.ext.asyncio import AsyncSession
from app.core.database import get_db
from app.repositories.usuario_repository import UsuarioRepository
from app.domain.schemas import UsuarioCreate, UsuarioUpdate, UsuarioResponse, PaginatedUsuarios, MessageResponse
from app.core.security import get_password_hash

router = APIRouter(prefix="/usuarios", tags=["Usuarios"])

@router.get("/", response_model=PaginatedUsuarios)
async def list_usuarios(
    page: int = 1,
    page_size: int = 20,
    role: Optional[str] = None,
    search: Optional[str] = None,
    db: AsyncSession = Depends(get_db)
):
    repo = UsuarioRepository(db)
    if search:
        items, total = await repo.search(search, role=role, page=page, page_size=page_size)
    else:
        filters = {}
        if role: filters["role"] = role
        items, total = await repo.list(page=page, page_size=page_size, filters=filters, order_by="nombre")
    total_pages = max(1, (total + page_size - 1) // page_size)
    return PaginatedUsuarios(items=[UsuarioResponse.model_validate(u) for u in items], total=total, page=page, page_size=page_size, total_pages=total_pages)

@router.get("/by-ci/{ci}", response_model=Optional[UsuarioResponse])
async def get_usuario_by_ci(ci: str, db: AsyncSession = Depends(get_db)):
    repo = UsuarioRepository(db)
    user = await repo.get_by_ci(ci)
    if not user:
        return None
    return UsuarioResponse.model_validate(user)

@router.post("/", response_model=UsuarioResponse, status_code=201)
async def create_usuario(data: UsuarioCreate, db: AsyncSession = Depends(get_db)):
    repo = UsuarioRepository(db)
    existing = await repo.get_by_email(data.email)
    if existing:
        raise HTTPException(status_code=409, detail="Email ya registrado")
    if data.ci:
        existing_ci = await repo.get_by_ci(data.ci)
        if existing_ci:
            raise HTTPException(status_code=409, detail="CI ya registrado")
    pwd_hash = get_password_hash(data.password)
    user = await repo.create(ci=data.ci, nombre=data.nombre, apellido=data.apellido, email=data.email, password_hash=pwd_hash, celular=data.celular, departamento=data.departamento, role=data.role)
    await db.flush()
    await db.refresh(user)
    return UsuarioResponse.model_validate(user)

@router.get("/{user_id}", response_model=UsuarioResponse)
async def get_usuario(user_id: str, db: AsyncSession = Depends(get_db)):
    repo = UsuarioRepository(db)
    user = await repo.get(user_id)
    if not user: raise HTTPException(status_code=404, detail="Usuario no encontrado")
    return UsuarioResponse.model_validate(user)

@router.patch("/{user_id}", response_model=UsuarioResponse)
async def update_usuario(user_id: str, data: UsuarioUpdate, db: AsyncSession = Depends(get_db)):
    repo = UsuarioRepository(db)
    user = await repo.get(user_id)
    if not user: raise HTTPException(status_code=404, detail="Usuario no encontrado")
    update_data = data.model_dump(exclude_unset=True)
    if "password" in update_data:
        update_data["password_hash"] = get_password_hash(update_data.pop("password"))
    if "ci" in update_data and update_data["ci"]:
        existing_ci = await repo.get_by_ci(update_data["ci"])
        if existing_ci and str(existing_ci.id) != user_id:
            raise HTTPException(status_code=409, detail="CI ya registrado por otro usuario")
    user = await repo.update(user_id, **update_data)
    return UsuarioResponse.model_validate(user)

@router.delete("/{user_id}", response_model=MessageResponse)
async def delete_usuario(user_id: str, db: AsyncSession = Depends(get_db)):
    repo = UsuarioRepository(db)
    success = await repo.delete(user_id)
    if not success: raise HTTPException(status_code=404, detail="Usuario no encontrado")
    return MessageResponse(message="Usuario eliminado", success=True)
