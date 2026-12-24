"use strict";
import * as eventos from "../services/evento.services.js";
import { registrarActividad } from "../services/actividad.services.js";
import { borrarImagenEvento } from "../upload/evento.upload.js";
import {
    EventoValidation,
    SolicitudExpositorValidation,
    ResolverSolicitudExpositorValidation,
    ListadoSolicitudesExpositorValidation,
} from "../validations/evento.validation.js";

const manejar = (nombre, mensaje, fn) => async (req, res) => {
    try {
        await fn(req, res);
    } catch (error) {
        if (error.status) return res.status(error.status).json({ message: error.message });
        console.error(`Error en ${nombre}:`, error);
        res.status(500).json({ message: mensaje });
    }
};

const descartarArchivo = async (req) => {
    if (req.file) await borrarImagenEvento(`/uploads/eventos/${req.file.filename}`);
};

export const getEventos = manejar("getEventos", "Error interno al obtener los eventos", async (req, res) => {
    const estado = ["proximamente", "aplazado", "terminado"].includes(req.query.estado) ? req.query.estado : "";
    res.status(200).json({ eventos: await eventos.getEventosService({ estado }) });
});

export const getEvento = manejar("getEvento", "Error interno al obtener el evento", async (req, res) => {
    res.status(200).json(await eventos.getEventoService(req.params.id_evento));
});

export const crearEvento = manejar("crearEvento", "Error interno al crear el evento", async (req, res) => {
    const { error, value } = EventoValidation.validate(req.body);
    if (error) {
        await descartarArchivo(req);
        return res.status(400).json({ message: error.details[0].message });
    }
    const evento = await eventos.crearEventoService(value, req.file);
    registrarActividad({ tipo: "eventos", descripcion: `Creó el evento «${evento?.titulo ?? value.titulo}»`, req });
    res.status(201).json({ message: "Evento creado", evento });
});

export const actualizarEvento = manejar("actualizarEvento", "Error interno al actualizar el evento", async (req, res) => {
    const { error, value } = EventoValidation.validate(req.body);
    if (error) {
        await descartarArchivo(req);
        return res.status(400).json({ message: error.details[0].message });
    }
    const evento = await eventos.actualizarEventoService(req.params.id_evento, value, req.file);
    registrarActividad({
        tipo: "eventos",
        descripcion: `Editó el evento «${evento?.titulo ?? value.titulo}»${value.avisar ? " y avisó por correo" : ""}`,
        req,
    });
    res.status(200).json({ message: "Evento actualizado", evento });
});

export const eliminarEvento = manejar("eliminarEvento", "Error interno al eliminar el evento", async (req, res) => {
    let titulo = "";
    try {
        titulo = (await eventos.getEventoService(req.params.id_evento))?.titulo ?? "";
    } catch {
        titulo = "";
    }
    await eventos.eliminarEventoService(req.params.id_evento);
    registrarActividad({ tipo: "eventos", descripcion: `Eliminó el evento ${titulo ? `«${titulo}»` : `#${req.params.id_evento}`}`, req });
    res.status(200).json({ message: "Evento eliminado" });
});

export const getGaleria = manejar("getGaleria", "Error interno al obtener las fotos", async (req, res) => {
    res.status(200).json(await eventos.getGaleriaService(req.params.id_evento));
});

export const agregarFotoGaleria = manejar("agregarFotoGaleria", "Error interno al subir la foto", async (req, res) => {
    res.status(201).json(await eventos.agregarFotoGaleriaService(req.params.id_evento, req.file));
});

export const eliminarFotoGaleria = manejar("eliminarFotoGaleria", "Error interno al quitar la foto", async (req, res) => {
    res.status(200).json(await eventos.eliminarFotoGaleriaService(req.params.id_evento, req.params.id_imagen));
});

export const crearSolicitudExpositor = manejar("crearSolicitudExpositor", "Error interno al enviar la solicitud", async (req, res) => {
    const { error, value } = SolicitudExpositorValidation.validate(req.body);
    if (error) return res.status(400).json({ message: error.details[0].message });
    const solicitud = await eventos.crearSolicitudExpositorService(req.usuario.id_usuario, value);
    registrarActividad({ tipo: "eventos", descripcion: "Solicitó ser expositor/a en un evento", req });
    res.status(201).json({ message: "Solicitud enviada", solicitud });
});

export const getMisSolicitudesExpositor = manejar("getMisSolicitudesExpositor", "Error interno al obtener tus solicitudes", async (req, res) => {
    res.status(200).json(await eventos.getMisSolicitudesExpositorService(req.usuario.id_usuario));
});

export const getSolicitudesExpositor = manejar("getSolicitudesExpositor", "Error interno al obtener las solicitudes", async (req, res) => {
    const { error, value } = ListadoSolicitudesExpositorValidation.validate(req.query);
    if (error) return res.status(400).json({ message: error.details[0].message });
    res.status(200).json(await eventos.getSolicitudesExpositorService(value));
});

export const resolverSolicitudExpositor = manejar("resolverSolicitudExpositor", "Error interno al revisar la solicitud", async (req, res) => {
    const { error, value } = ResolverSolicitudExpositorValidation.validate(req.body);
    if (error) return res.status(400).json({ message: error.details[0].message });
    const resultado = await eventos.resolverSolicitudExpositorService(req.params.id_solicitud, value);
    registrarActividad({
        tipo: "eventos",
        descripcion: `${value.accion === "aprobar" ? "Aprobó" : "Rechazó"} la solicitud de expositor #${req.params.id_solicitud}`,
        req,
    });
    res.status(200).json(resultado);
});

export const cancelarSolicitudExpositor = manejar("cancelarSolicitudExpositor", "Error interno al cancelar la solicitud", async (req, res) => {
    res.status(200).json(await eventos.cancelarSolicitudExpositorService(req.params.id_solicitud, req.usuario.id_usuario));
});