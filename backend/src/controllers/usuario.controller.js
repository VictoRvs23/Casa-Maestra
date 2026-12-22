"use strict";
import * as usuarioService from "../services/usuario.services.js";

export const getUsuario = async (req, res) => {
    try {

        const usuario = await usuarioService.getUsuarioService(req.params.id_usuario);
        res.status(200).json(usuario);

    } catch (error) {
        if (error.status) return res.status(error.status).json({ message: error.message });
        console.error("Error en getUsuario:", error);
        res.status(500).json({ message: "Error interno al obtener usuario" });
    }
};

export const getUsuarios = async (req, res) => {
    try {
        const resultado = await usuarioService.getUsuariosService(req.query);
        res.status(200).json(resultado);

    } catch (error) {

        console.error("Error en getUsuarios:", error);
        res.status(500).json({ message: "Error interno al obtener usuarios" });
    }
};

export const createUsuario = async (req, res) => {
    try {
        const usuario = await usuarioService.createUsuarioService(req.body);
        res.status(201).json({ message: "Usuario creado correctamente.", usuario });

    } catch (error) {
        if (error.status) return res.status(error.status).json({ message: error.message });

        if ((error.code || error.driverError?.code) === "23505") {
            return res.status(409).json({ message: "El correo o el nombre de usuario ya está en uso." });
        }

        console.error("Error en createUsuario:", error);
        res.status(500).json({ message: "Error interno al crear el usuario" });
    }
};

export const updateUsuario = async (req, res) => {
    try {
        let data = { ...req.body };

        const esGestor = ["Admin", "Fundador/a"].includes(req.usuario.rol);
        const esPropio = String(req.usuario.id_usuario) === String(req.params.id_usuario);

        if (!esGestor) delete data.rol;

        if (esGestor && !esPropio) {
            data = data.rol !== undefined ? { rol: data.rol } : {};
            if (Object.keys(data).length === 0) {
                return res.status(400).json({ message: "Desde aquí solo se puede cambiar el rol." });
            }
        }

        if (data.rol !== undefined) {
            await usuarioService.validarCambioRolService(req.params.id_usuario, data.rol, req.usuario.id_usuario);
        }

        const usuario = await usuarioService.updateUsuarioService(req.params.id_usuario, data);
        res.status(200).json({ message: "Usuario actualizado", usuario });

    } catch (error) {

        if (error.status) return res.status(error.status).json({ message: error.message });

        if ((error.code || error.driverError?.code) === "23505") {
            return res.status(409).json({ message: "El correo o el nombre de usuario ya está en uso." });
        }

        console.error("Error en updateUsuario:", error);
        res.status(500).json({ message: "Error interno al actualizar" });
    }
};

export const cambiarContrasena = async (req, res) => {
    try {
        const { contraseña_actual, contraseña_nueva } = req.body;

        if (!contraseña_actual || !contraseña_nueva) {
            return res.status(400).json({ message: "Debes indicar la contraseña actual y la nueva." });
        }
        if (contraseña_nueva.length < 8) {
            return res.status(400).json({ message: "La nueva contraseña debe tener al menos 8 caracteres." });
        }

        await usuarioService.cambiarContrasenaService(req.params.id_usuario, contraseña_actual, contraseña_nueva);
        res.status(200).json({ message: "Contraseña actualizada correctamente" });

    } catch (error) {
        if (error.status) return res.status(error.status).json({ message: error.message });
        console.error("Error en cambiarContrasena:", error);
        res.status(500).json({ message: "Error interno al cambiar la contraseña" });
    }
};

export const subirAvatar = async (req, res) => {
    try {
        if (!req.file) {
            return res.status(400).json({ message: "No se recibió ninguna imagen." });
        }

        const rutaPublica = `/uploads/avatars/${req.file.filename}`;
        const usuario = await usuarioService.updateUsuarioService(req.params.id_usuario, { avatar: rutaPublica });

        res.status(200).json({ message: "Avatar actualizado", usuario });
    } catch (error) {
        if (error.status) return res.status(error.status).json({ message: error.message });
        console.error("Error en subirAvatar:", error);
        res.status(500).json({ message: "Error interno al subir el avatar" });
    }
};

export const deleteUsuario = async (req, res) => {
    try {
        await usuarioService.deleteUsuarioService(req.params.id_usuario);
        res.status(200).json({ message: "Usuario eliminado" });

    } catch (error) {

        if (error.status) return res.status(error.status).json({ message: error.message });
        console.error("Error en deleteUsuario:", error);
        res.status(500).json({ message: "Error interno al eliminar" });
    }
};

export const cambiarEstadoUsuario = async (req, res) => {
    try {
        const { activo } = req.body;
        if (typeof activo !== "boolean") {
            return res.status(400).json({ message: "Indica si la cuenta debe quedar activa o desactivada." });
        }

        const usuario = await usuarioService.cambiarEstadoUsuarioService(req.params.id_usuario, activo, req.usuario.id_usuario);
        res.status(200).json({
            message: activo ? "Cuenta activada" : "Cuenta desactivada",
            usuario: { id_usuario: usuario.id_usuario, activo: usuario.activo },
        });
    } catch (error) {
        if (error.status) return res.status(error.status).json({ message: error.message });
        console.error("Error en cambiarEstadoUsuario:", error);
        res.status(500).json({ message: "Error interno al cambiar el estado de la cuenta" });
    }
};