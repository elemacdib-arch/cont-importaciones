"""CONT - Sistema de Importaciones. Main Application."""
from contextlib import asynccontextmanager
from fastapi import FastAPI, Request
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse
from app.core.config import settings
from app.core.database import init_db, engine
from app.api.v1 import auth, usuarios, dashboard, contenedores, productos, tracking, contratos, pagos, reportes

@asynccontextmanager
async def lifespan(app: FastAPI):
    print(f"{settings.APP_NAME} v{settings.VERSION} iniciando...")
    try:
        await init_db()
        print("Base de datos inicializada correctamente")
    except Exception as e:
        print(f"Error al inicializar BD: {e}")
    yield
    await engine.dispose()
    print("Servicio detenido")

app = FastAPI(title=settings.APP_NAME, version=settings.VERSION, lifespan=lifespan, docs_url="/api/docs", redoc_url="/api/redoc")
app.add_middleware(CORSMiddleware, allow_origins=settings.cors_origins_list, allow_credentials=True, allow_methods=["*"], allow_headers=["*"])
app.include_router(auth.router, prefix="/api/v1")
app.include_router(usuarios.router, prefix="/api/v1")
app.include_router(dashboard.router, prefix="/api/v1")
app.include_router(contenedores.router, prefix="/api/v1")
app.include_router(productos.router, prefix="/api/v1")
app.include_router(tracking.router, prefix="/api/v1")
app.include_router(contratos.router, prefix="/api/v1")
app.include_router(pagos.router, prefix="/api/v1")
app.include_router(reportes.router, prefix="/api/v1")

@app.exception_handler(Exception)
async def global_exception_handler(request: Request, exc: Exception):
    return JSONResponse(status_code=500, content={"detail": "Error interno del servidor"})

@app.get("/health", tags=["Health"])
async def health():
    return {"status": "healthy", "app": settings.APP_NAME, "version": settings.VERSION}

