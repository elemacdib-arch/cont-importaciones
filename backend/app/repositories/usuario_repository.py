from typing import Optional
from sqlalchemy import select, or_, func
from app.repositories.base import BaseRepository
from app.domain.models import Usuario

class UsuarioRepository(BaseRepository[Usuario]):
    def __init__(self, db):
        super().__init__(Usuario, db)

    async def get_by_email(self, email: str) -> Optional[Usuario]:
        result = await self.db.execute(select(self.model).where(self.model.email == email))
        return result.scalar_one_or_none()

    async def get_by_ci(self, ci: str) -> Optional[Usuario]:
        result = await self.db.execute(select(self.model).where(self.model.ci == ci))
        return result.scalar_one_or_none()

    async def search(self, query: str, role: Optional[str] = None, page: int = 1, page_size: int = 20):
        q = select(self.model)
        conditions = []
        if query:
            like_pat = f"%{query}%"
            conditions.append(or_(
                self.model.ci.ilike(like_pat),
                self.model.nombre.ilike(like_pat),
                self.model.apellido.ilike(like_pat),
                self.model.email.ilike(like_pat),
                self.model.celular.ilike(like_pat),
            ))
        if role:
            conditions.append(self.model.role == role)
        if conditions:
            q = q.where(*conditions)
        count_q = select(self.model.id).where(*conditions) if conditions else select(self.model.id)
        total_result = await self.db.execute(select(func.count()).select_from(count_q.subquery()))
        total = total_result.scalar() or 0
        q = q.order_by(self.model.nombre.asc())
        offset = (page - 1) * page_size
        q = q.offset(offset).limit(page_size)
        result = await self.db.execute(q)
        return list(result.scalars().all()), total
