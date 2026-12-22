import { AppDataSource } from "../config/configDb.js";
import UsuarioEntity from "../entities/usuario.entity.js";
import bcrypt from "bcrypt";
import { ILike, In } from "typeorm";
import { sincronizarTarjetaConRol, ocultarTarjetaDeUsuario, asegurarTarjetaDeUsuario, debeTenerTarjeta } from "./tarjeta.services.js";
import { notificarCambioContrasena, notificarCambioCorreo, notificarCambioRol } from "./notificacion.eventos.js";

const usuarioRepository = AppDataSource.getRepository(UsuarioEntity);

const CAMPOS_UNICOS = [
    { campo: "email", mensaje: "El correo ya está registrado." },
    { campo: "nombre_usuario", mensaje: "El nombre de usuario ya está en uso." },
    { campo: "telefono", mensaje: "El teléfono ya está registrado." },
];
 
const verificarUnicos = async (datos, idExcluido = null) => {
    for (const { campo, mensaje } of CAMPOS_UNICOS) {
        if (!datos[campo]) continue;
        const existente = await usuarioRepository.findOneBy({ [campo]: datos[campo] });
        if (existente && existente.id_usuario !== idExcluido) throw { status: 409, message: mensaje };
    }
};

export const getUsuarioService = async (id_usuario) => {
    const usuario = await usuarioRepository.findOneBy({ id_usuario: parseInt(id_usuario) });

    if (!usuario) throw { status: 404, message: "Usuario no encontrado" };
    return usuario;
};

const ROLES_GESTION = ["Admin", "Fundador/a"];

export const validarCambioRolService = async (id_objetivo, rolNuevo, id_solicitante) => {
    const objetivo = await usuarioRepository.findOneBy({ id_usuario: parseInt(id_objetivo) });
    if (!objetivo) throw { status: 404, message: "Usuario no encontrado" };

    if (objetivo.rol === rolNuevo) return;

    if (String(objetivo.id_usuario) === String(id_solicitante)) {
        throw { status: 403, message: "No puedes cambiar tu propio rol." };
    }

    if (ROLES_GESTION.includes(objetivo.rol) && !ROLES_GESTION.includes(rolNuevo)) {
        const gestores = await usuarioRepository.count({ where: { rol: In(ROLES_GESTION) } });
        if (gestores <= 1) {
            throw { status: 409, message: "Debe quedar al menos un Admin o Fundador/a en el sistema." };
        }
    }
};

export const getUsuariosService = async (query) => {
    const { rol, busqueda, page = 1, limit = 6 } = query;

    const qb = usuarioRepository.createQueryBuilder("usuario")
        .select([
            "usuario.id_usuario",
            "usuario.nombre_usuario",
            "usuario.nombre",
            "usuario.apellido",
            "usuario.email",
            "usuario.telefono",
            "usuario.rol",
            "usuario.tambien_residente",
            "usuario.activo",
        ])
        .orderBy("usuario.created_at", "DESC");

    if (rol) {
        qb.andWhere("usuario.rol = :rol", { rol });
    }

    if (busqueda) {
        qb.andWhere(
            "(usuario.nombre ILIKE :busqueda OR usuario.apellido ILIKE :busqueda OR usuario.email ILIKE :busqueda OR usuario.nombre_usuario ILIKE :busqueda)",
            { busqueda: `%${busqueda}%` }
        );
    }

    const pageNum = parseInt(page) || 1;
    const limitNum = parseInt(limit) || 6;

    qb.skip((pageNum - 1) * limitNum).take(limitNum);

    const [usuarios, total] = await qb.getManyAndCount();

    return {
        usuarios,
        total,
        page: pageNum,
        totalPages: Math.ceil(total / limitNum),
    };
};

export const createUsuarioService = async ({ nombre_usuario, nombre, apellido, email, telefono, contraseña, rol }) => {
    await verificarUnicos({ email, nombre_usuario, telefono });

    const contraseñaEncriptada = await bcrypt.hash(contraseña, 10);

    const nuevoUsuario = usuarioRepository.create({
        nombre_usuario,
        nombre,
        apellido,
        email,
        telefono,
        contraseña: contraseñaEncriptada,
        rol,
    });
    const guardado = await usuarioRepository.save(nuevoUsuario);

    if (guardado.rol !== "Cliente") {
        await sincronizarTarjetaConRol(guardado, "Cliente");
    }

    const { contraseña: _omitida, ...usuarioPublico } = guardado;
    return usuarioPublico;
};

const ROLES_QUE_PUEDEN_ASCENDER = {
    Residente: ["Cliente", "Tallerista"],
    Tallerista: ["Cliente"],
};

export const ascenderRolService = async (id_usuario, rolNuevo) => {
    const usuario = await usuarioRepository.findOneBy({ id_usuario: parseInt(id_usuario) });
    if (!usuario || !ROLES_QUE_PUEDEN_ASCENDER[rolNuevo]?.includes(usuario.rol)) return false;

    const rolAnterior = usuario.rol;
    await usuarioRepository.update(usuario.id_usuario, { rol: rolNuevo });
    const actualizado = await usuarioRepository.findOneBy({ id_usuario: usuario.id_usuario });

    await notificarCambioRol(actualizado.id_usuario, actualizado.rol);
    await sincronizarTarjetaConRol(actualizado, rolAnterior, usuario.tambien_residente);
    return true;
};

export const updateUsuarioService = async (id_usuario, data) => {
    const usuario = await usuarioRepository.findOneBy({ id_usuario: parseInt(id_usuario) });

    if (!usuario) throw { status: 404, message: "Usuario no encontrado" };

    delete data.contraseña;

    await verificarUnicos(data, usuario.id_usuario);

    if (data.fecha_nacimiento === "") data.fecha_nacimiento = null;

    const { rol: rolAnterior, email: emailAnterior, tambien_residente: tambienAnterior } = usuario;

    await usuarioRepository.update(id_usuario, data);
    const actualizado = await usuarioRepository.findOneBy({ id_usuario: parseInt(id_usuario) });

    if (actualizado.rol !== rolAnterior) {
        await notificarCambioRol(actualizado.id_usuario, actualizado.rol);
    }
    if (actualizado.rol !== rolAnterior || actualizado.tambien_residente !== tambienAnterior) {
        await sincronizarTarjetaConRol(actualizado, rolAnterior, tambienAnterior);
    }
    if (actualizado.email !== emailAnterior) await notificarCambioCorreo(actualizado.id_usuario);

    return actualizado;
};

export const cambiarContrasenaService = async (id_usuario, contraseñaActual, contraseñaNueva) => {
    const usuario = await usuarioRepository.findOneBy({ id_usuario: parseInt(id_usuario) });

    if (!usuario) throw { status: 404, message: "Usuario no encontrado" };

    const coincide = await bcrypt.compare(contraseñaActual, usuario.contraseña);
    if (!coincide) {
        throw { status: 401, message: "La contraseña actual es incorrecta" };
    }

    const nuevaEncriptada = await bcrypt.hash(contraseñaNueva, 10);
    await usuarioRepository.update(id_usuario, { contraseña: nuevaEncriptada });
    await notificarCambioContrasena(usuario.id_usuario);

    return true;
};

export const deleteUsuarioService = async (id_usuario) => {
    const usuario = await usuarioRepository.findOneBy({ id_usuario: parseInt(id_usuario) });

    if (!usuario) throw { status: 404, message: "Usuario no encontrado" };
    await ocultarTarjetaDeUsuario(usuario.id_usuario);
    await usuarioRepository.delete(id_usuario);
    return true;
};

export const cambiarEstadoUsuarioService = async (id_usuario, activo, id_solicitante) => {
    const usuario = await usuarioRepository.findOneBy({ id_usuario: parseInt(id_usuario) });
    if (!usuario) throw { status: 404, message: "Usuario no encontrado" };

    if (usuario.activo === activo) return usuario;

    if (!activo) {
        if (String(usuario.id_usuario) === String(id_solicitante)) {
            throw { status: 403, message: "No puedes desactivar tu propia cuenta." };
        }

        if (ROLES_GESTION.includes(usuario.rol)) {
            const gestoresActivos = await usuarioRepository.count({ where: { rol: In(ROLES_GESTION), activo: true } });
            if (gestoresActivos <= 1) {
                throw { status: 409, message: "Debe quedar al menos un Admin o Fundador/a activo en el sistema." };
            }
        }
    }

    await usuarioRepository.update(usuario.id_usuario, { activo });
    const actualizado = await usuarioRepository.findOneBy({ id_usuario: usuario.id_usuario });

    if (debeTenerTarjeta(actualizado)) {
        if (activo) await asegurarTarjetaDeUsuario(actualizado);
        else await ocultarTarjetaDeUsuario(actualizado.id_usuario);
    }

    return actualizado;
};