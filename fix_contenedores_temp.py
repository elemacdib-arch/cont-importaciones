import pathlib
content = pathlib.Path("app/api/v1/contenedores.py").read_text(encoding="utf-8")
content = content.rstrip()
nuevo = chr(10).join([
    "",
    '@router.post("/desasignar", response_model=MessageResponse)',
    'async def desasignar_producto(data: AsignarRequest, db: AsyncSession = Depends(get_db)):',
    '    """Desasigna un producto y elimina contenedor vacio (excepto #001)."""',
    "    producto_id = data.producto_id",
    "    det_result = await db.execute(select(ContenedorDetalle).where(ContenedorDetalle.producto_id == producto_id))",
    "    detalle = det_result.scalar_one_or_none()",
    '    if not detalle:',
    '        raise HTTPException(status_code=404, detail="Producto no asignado a ningun contenedor")',
    "    contenedor_id = detalle.contenedor_id",
    "    await db.delete(detalle)",
    "    await db.flush()",
    "    restantes = await db.execute(select(func.count()).select_from(ContenedorDetalle).where(ContenedorDetalle.contenedor_id == contenedor_id))",
    "    count = restantes.scalar() or 0",
    "    if count == 0:",
    "        cont_result = await db.execute(select(Contenedor).where(Contenedor.id == contenedor_id))",
    "        contenedor = cont_result.scalar_one_or_none()",
    "        if contenedor and contenedor.numero > 1:",
    "            await db.delete(contenedor)",
    "            await db.flush()",
    '            return MessageResponse(message=f"Producto desasignado. Contenedor {contenedor.codigo} eliminado por estar vacio", success=True)',
    '    return MessageResponse(message="Producto desasignado del contenedor", success=True)',
    ""
])
content += nuevo
pathlib.Path("app/api/v1/contenedores.py").write_text(content, encoding="utf-8")
print("contenedores.py actualizado con desasignar")
