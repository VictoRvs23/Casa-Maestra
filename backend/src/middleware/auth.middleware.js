"use strict";
import jwt from "jsonwebtoken";
import { JWT_SECRET } from "../config/configEnv.js";
import { AppDataSource } from "../config/configDb.js";
import UsuarioEntity from "../entities/usuario.entity.js";

const INTERVALO_ACTIVIDAD_MS = 60 * 1000;

export async function verifyToken(req, res, next) {
    try {
        const authHeader = req.headers["authorization"];
        
        if (!authHeader) {
            return res.status(401).json({ message: "No se entregó un token de acceso" });
        }
        
        const token = authHeader.startsWith("Bearer ") ? authHeader.slice(7) : authHeader;
        
        const decoded = jwt.verify(token, JWT_SECRET);
        
        req.usuario = {
            id_usuario: decoded.id_usuario,
            email: decoded.email,   
            rol: decoded.rol, 
            nombre: decoded.nombre,
            apellido: decoded.apellido,
        };

        const cuenta = await AppDataSource.getRepository(UsuarioEntity).findOne({
            where: { id_usuario: parseInt(decoded.id_usuario) },
            select: ["id_usuario", "activo", "ultima_actividad"],
        });
        if (cuenta && cuenta.activo === false) {
            return res.status(401).json({
                code: "CUENTA_DESACTIVADA",
                message: "Tu cuenta está desactivada. Contacta al equipo de Casa Maestra.",
            });
        }

        const sinRegistro = !cuenta?.ultima_actividad;
        if (cuenta && (sinRegistro || Date.now() - new Date(cuenta.ultima_actividad).getTime() > INTERVALO_ACTIVIDAD_MS)) {
            AppDataSource.getRepository(UsuarioEntity)
                .query("UPDATE usuarios SET ultima_actividad = $1 WHERE id_usuario = $2", [new Date(), cuenta.id_usuario])
                .catch(() => {});
        }

        return next();
    } catch (error) {
        return res.status(403).json({ 
            error: "Token inválido o expirado", 
            details: error.message 
        });
    }
}

export const authorizeRoles = (...roles_permitidos) => {
    return (req, res, next) => {
        if (!req.usuario || !roles_permitidos.includes(req.usuario.rol)) {
            return res.status(403).json({ 
                message: `Acceso denegado: Esta acción requiere rol de ${roles_permitidos.join(" o ")}.` 
            });
        }
        return next();
    };
};

export function identificarSiHay(req, res, next) {
    try {
        const authHeader = req.headers["authorization"];
        if (authHeader) {
            const token = authHeader.startsWith("Bearer ") ? authHeader.slice(7) : authHeader;
            const decoded = jwt.verify(token, JWT_SECRET);
            req.usuario = { id_usuario: decoded.id_usuario, rol: decoded.rol };
        }
    } catch {
    }
    next();
}