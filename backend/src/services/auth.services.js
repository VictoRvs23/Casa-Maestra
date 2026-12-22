import { AppDataSource } from "../config/configDb.js";
import UsuarioEntity from "../entities/usuario.entity.js";
import ReservaEntity from "../entities/reserva.entity.js";
import bcrypt from "bcrypt";
import jwt from "jsonwebtoken";
import crypto from "crypto";
import { JWT_SECRET, FRONTEND_URL } from "../config/configEnv.js";
import { notificarBienvenida, notificarCambioContrasena } from "./notificacion.eventos.js";
import { enviarCorreo, plantillaRecuperacion } from "./correo.services.js";

const usuarioRepository = AppDataSource.getRepository(UsuarioEntity);
const reservaRepository = AppDataSource.getRepository(ReservaEntity);

const pagosHabilitado = async (usuario) => {
    if (usuario.rol !== "Cliente") return true;
    const reservas = await reservaRepository.count({ where: { usuario: { id_usuario: usuario.id_usuario } } });
    return reservas > 0;
};

const esResidente = (usuario) =>
    usuario.rol === "Residente" || (["Admin", "Fundador/a"].includes(usuario.rol) && Boolean(usuario.tambien_residente));

export const loginService = async ({ email, contraseña }) => {
    const usuario = await usuarioRepository.findOneBy({ email });
    if (!usuario) {
        throw { status: 404, message: "Usuario no encontrado" };
    }

    const isMatch = await bcrypt.compare(contraseña, usuario.contraseña);
    if (!isMatch) {
        throw { status: 401, message: "Contraseña incorrecta" };
    }

    if (usuario.activo === false) {
        throw { status: 403, message: "Tu cuenta está desactivada. Contacta al equipo de Casa Maestra." };
    }

    const token = jwt.sign(
        { id_usuario: usuario.id_usuario, nombre_usuario: usuario.nombre_usuario, nombre: usuario.nombre,
            apellido: usuario.apellido, email: usuario.email, telefono: usuario.telefono, rol: usuario.rol },
        JWT_SECRET,
        { expiresIn: "1d" } 
    );

    return { 
        token, 
        usuario: { 
            id_usuario: usuario.id_usuario,
            nombre_usuario: usuario.nombre_usuario, 
            nombre: usuario.nombre, 
            apellido: usuario.apellido,
            email: usuario.email,
            telefono: usuario.telefono,
            rol: usuario.rol,
            es_residente: esResidente(usuario),
            pagos_habilitado: await pagosHabilitado(usuario)
        } 
    };
};

export const renovarSesionService = async (id_usuario) => {
    const usuario = await usuarioRepository.findOneBy({ id_usuario: parseInt(id_usuario) });
    if (!usuario) throw { status: 404, message: "Usuario no encontrado" };
    if (usuario.activo === false) {
        throw { status: 401, message: "Tu cuenta está desactivada. Contacta al equipo de Casa Maestra." };
    }

    const token = jwt.sign(
        { id_usuario: usuario.id_usuario, nombre_usuario: usuario.nombre_usuario, nombre: usuario.nombre,
            apellido: usuario.apellido, email: usuario.email, telefono: usuario.telefono, rol: usuario.rol },
        JWT_SECRET,
        { expiresIn: "1d" }
    );

    return {
        token,
        usuario: {
            id_usuario: usuario.id_usuario,
            nombre_usuario: usuario.nombre_usuario,
            nombre: usuario.nombre,
            apellido: usuario.apellido,
            email: usuario.email,
            telefono: usuario.telefono,
            rol: usuario.rol,
            es_residente: esResidente(usuario),
            pagos_habilitado: await pagosHabilitado(usuario)
        }
    };
};

export const registroService = async ({ nombre_usuario, nombre, apellido, email, contraseña, telefono }) => {
    const usuarioExistente = await usuarioRepository.findOneBy({ email });
    if (usuarioExistente) {
        throw { status: 409, message: "El correo ya está registrado" };
    }

    const nombreUsuarioExistente = await usuarioRepository.findOneBy({ nombre_usuario });
    if (nombreUsuarioExistente) {
        throw { status: 409, message: "El nombre de usuario ya está en uso" };
    }

    const telefonoExistente = await usuarioRepository.findOneBy({ telefono });
    if (telefonoExistente) {
        throw { status: 409, message: "El teléfono ya está registrado" };
    }

    const salt = await bcrypt.genSalt(10);
    const contraseñaEncriptada = await bcrypt.hash(contraseña, salt);

    const nuevoUsuario = usuarioRepository.create({
        nombre_usuario,
        nombre,
        apellido,
        email,
        telefono,
        contraseña: contraseñaEncriptada,
        rol: "Cliente",
    });

    const usuarioGuardado = await usuarioRepository.save(nuevoUsuario);

    await notificarBienvenida(usuarioGuardado.id_usuario, usuarioGuardado.nombre);

    const token = jwt.sign(
        {
            id_usuario: usuarioGuardado.id_usuario,
            nombre_usuario: usuarioGuardado.nombre_usuario,
            nombre: usuarioGuardado.nombre,
            apellido: usuarioGuardado.apellido,
            email: usuarioGuardado.email,
            telefono: usuarioGuardado.telefono,
            rol: usuarioGuardado.rol,
        },
        JWT_SECRET,
        { expiresIn: "1d" }
    );

    return {
        token,
        usuario: {
            id_usuario: usuarioGuardado.id_usuario,
            nombre_usuario: usuarioGuardado.nombre_usuario,
            nombre: usuarioGuardado.nombre,
            apellido: usuarioGuardado.apellido,
            email: usuarioGuardado.email,
            telefono: usuarioGuardado.telefono,
            rol: usuarioGuardado.rol,
        },
    };
};

export const MINUTOS_TOKEN_RECUPERACION = 60;
const ESPERA_ENTRE_SOLICITUDES_MIN = 2;

const hashToken = (token) => crypto.createHash("sha256").update(token).digest("hex");

export const urlRecuperacion = (token) =>
    `${FRONTEND_URL.replace(/\/$/, "")}/restablecer-clave?token=${token}`;

export const generarEnlaceRecuperacion = async (id_usuario) => {
    const token = crypto.randomBytes(32).toString("hex");
    await usuarioRepository.update(id_usuario, {
        reset_token_hash: hashToken(token),
        reset_expira: new Date(Date.now() + MINUTOS_TOKEN_RECUPERACION * 60 * 1000),
    });
    return urlRecuperacion(token);
};

export const solicitarRecuperacionService = async ({ email }) => {
    const usuario = await usuarioRepository
        .createQueryBuilder("u")
        .addSelect("u.reset_expira")
        .where("u.email = :email", { email })
        .getOne();
    if (!usuario) return;

    const emitidoHaceMin = usuario.reset_expira
        ? MINUTOS_TOKEN_RECUPERACION - (usuario.reset_expira - Date.now()) / 60000
        : null;
    if (emitidoHaceMin !== null && emitidoHaceMin >= 0 && emitidoHaceMin < ESPERA_ENTRE_SOLICITUDES_MIN) return;

    const url = await generarEnlaceRecuperacion(usuario.id_usuario);
    enviarCorreo({
        para: usuario.email,
        asunto: "Restablece tu contraseña de Casa Maestra",
        ...plantillaRecuperacion({ nombre: usuario.nombre, url, minutos: MINUTOS_TOKEN_RECUPERACION }),
    });
};

export const restablecerClaveService = async ({ token, contraseña }) => {
    const usuario = await usuarioRepository
        .createQueryBuilder("u")
        .addSelect("u.reset_expira")
        .where("u.reset_token_hash = :hash", { hash: hashToken(token) })
        .getOne();

    if (!usuario || !usuario.reset_expira || new Date(usuario.reset_expira) < new Date()) {
        throw { status: 400, message: "El enlace no es válido o ya venció. Solicita uno nuevo." };
    }

    await usuarioRepository.update(usuario.id_usuario, {
        contraseña: await bcrypt.hash(contraseña, 10),
        reset_token_hash: null,
        reset_expira: null,
    });

    await notificarCambioContrasena(usuario.id_usuario);
};