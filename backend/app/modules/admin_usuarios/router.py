"""Gestión de usuarios y roles (T4-36). Solo ADMIN.

GET   /admin/usuarios        → lista (filtros `rol`, `activo`); nunca devuelve password_hash
POST  /admin/usuarios        → crea EMPLEADO o ADMIN con contraseña temporal (mínimo 8) · 201
PATCH /admin/usuarios/{id}   → cambia `nombre`, `rol` y/o `activo`

Reglas: un administrador no puede quitarse su propio rol de ADMIN ni desactivarse (409).
Una cuenta desactivada no puede iniciar sesión ni usar un token anterior (ya lo exige `usuario_actual`).
Errores: 401 · 403 · 404 · 409 correo repetido o cambio sobre la propia cuenta · 422 datos inválidos.
"""
from fastapi import APIRouter, Depends, Path, Query

from app.core.errores import Conflicto, NoEncontrado
from app.core.seguridad import hashear_password
from app.modules.admin_usuarios.esquemas import Rol, UsuarioAdmin, UsuarioCambios, UsuarioNuevo
from app.modules.admin_usuarios.repositorio import RepositorioUsuariosAdmin, get_repositorio_usuarios_admin
from app.modules.auth.dependencias import requiere_roles

router = APIRouter(prefix="/admin/usuarios", tags=["admin-usuarios"])
repo_dep = Depends(get_repositorio_usuarios_admin)
admin = Depends(requiere_roles("ADMIN"))


@router.get("", response_model=list[UsuarioAdmin])
def listar(rol: Rol | None = Query(None), activo: bool | None = Query(None), _=admin,
           repo: RepositorioUsuariosAdmin = repo_dep):
    return repo.listar(rol, activo)


@router.post("", response_model=UsuarioAdmin, status_code=201)
def crear(datos: UsuarioNuevo, _=admin, repo: RepositorioUsuariosAdmin = repo_dep):
    if repo.conn.execute("SELECT 1 FROM usuarios WHERE email = %s", (datos.email,)).fetchone():
        raise Conflicto("Ya existe una cuenta con ese correo.")
    return repo.obtener(repo.crear(datos.nombre, datos.email, hashear_password(datos.password), datos.rol))


@router.patch("/{usuario_id}", response_model=UsuarioAdmin)
def cambiar(datos: UsuarioCambios, usuario_id: int = Path(gt=0), yo: dict = admin,
            repo: RepositorioUsuariosAdmin = repo_dep):
    if repo.obtener(usuario_id) is None:
        raise NoEncontrado("El usuario no existe.")
    cambios = datos.model_dump(exclude_unset=True)
    if usuario_id == yo["id"]:
        if cambios.get("rol", "ADMIN") != "ADMIN":
            raise Conflicto("No puedes quitarte tu propio rol de administrador.")
        if cambios.get("activo") is False:
            raise Conflicto("No puedes desactivar tu propia cuenta.")
    repo.cambiar(usuario_id, cambios)
    return repo.obtener(usuario_id)
