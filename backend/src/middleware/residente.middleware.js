"use strict";
import { AppDataSource } from "../config/configDb.js";
import UsuarioEntity from "../entities/usuario.entity.js";

const usuarioRepository = AppDataSource.getRepository(UsuarioEntity);

export const esResidente = async (req, res, next) => {
    try {
        if (req.usuario?.rol === "Residente") return next();

        if (["Admin", "Fundador/a"].includes(req.usuario?.rol)) {
            const usuario = await usuarioRepository.findOneBy({ id_usuario: parseInt(req.usuario.id_usuario) });
            if (usuario?.tambien_residente) return next();
        }

        return res.status(403).json({ message: "Acceso denegado: Esta acción requiere ser residente." });
    } catch (error) {
        console.error("Error en esResidente:", error);
        return res.status(500).json({ message: "Error interno del servidor" });
    }
};