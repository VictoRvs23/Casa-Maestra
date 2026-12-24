"use strict";
import * as solicitudService from "../services/solicitudArriendo.services.js";
import { registrarActividad } from "../services/actividad.services.js";
import {
    CrearSolicitudArriendoValidation,
    ListadoSolicitudesQueryValidation,
    ResolverSolicitudValidation,
} from "../validations/solicitudArriendo.validation.js";

const manejar = (nombre, mensaje, fn) => async (req, res) => {
    try {
        await fn(req, res);
    } catch (error) {
        if (error.status) return res.status(error.status).json({ message: error.message });
        console.error(`Error en ${nombre}:`, error);
        res.status(500).json({ message: mensaje });
    }
};

export const crearSolicitud = manejar("crearSolicitud", "Error interno al enviar la solicitud", async (req, res) => {
    const { error, value } = CrearSolicitudArriendoValidation.validate(req.body);
    if (error) return res.status(400).json({ message: error.details[0].message });
    const solicitud = await solicitudService.crearSolicitudService(req.usuario.id_usuario, value);
    registrarActividad({ tipo: "reservas", descripcion: "Envió una solicitud de arriendo de taller", req });
    res.status(201).json({ message: "Solicitud enviada", solicitud });
});

export const getMisSolicitudes = manejar("getMisSolicitudes", "Error interno al obtener tus solicitudes", async (req, res) => {
    res.status(200).json(await solicitudService.getMisSolicitudesService(req.usuario.id_usuario));
});

export const getSolicitudes = manejar("getSolicitudes", "Error interno al obtener las solicitudes", async (req, res) => {
    const { error, value } = ListadoSolicitudesQueryValidation.validate(req.query);
    if (error) return res.status(400).json({ message: error.details[0].message });
    res.status(200).json(await solicitudService.getSolicitudesService(value));
});

export const resolverSolicitud = manejar("resolverSolicitud", "Error interno al revisar la solicitud", async (req, res) => {
    const { error, value } = ResolverSolicitudValidation.validate(req.body);
    if (error) return res.status(400).json({ message: error.details[0].message });
    const resultado = await solicitudService.resolverSolicitudService(req.params.id_solicitud, value);
    registrarActividad({
        tipo: "reservas",
        descripcion: `${value.accion === "aprobar" ? "Aprobó" : "Rechazó"} la solicitud de arriendo #${req.params.id_solicitud}`,
        req,
    });
    res.status(200).json(resultado);
});

export const cancelarSolicitud = manejar("cancelarSolicitud", "Error interno al cancelar la solicitud", async (req, res) => {
    await solicitudService.cancelarSolicitudService(req.params.id_solicitud, req.usuario.id_usuario);
    registrarActividad({ tipo: "reservas", descripcion: `Canceló la solicitud de arriendo #${req.params.id_solicitud}`, req });
    res.status(200).json({ message: "Solicitud cancelada" });
});