"use strict";
import fs from "fs";
import path from "path";
import * as pagoService from "../services/pago.services.js";
import { registrarActividad } from "../services/actividad.services.js";
import { enviarBoletaPdf } from "../services/comprobante.pdf.js";
import { enviarInformePdf } from "../services/informe.pdf.js";
import { DIRECTORIO_COMPROBANTES } from "../upload/comprobante.upload.js";
import { FRONTEND_URL } from "../config/configEnv.js";
import {
    AsignarTallerValidation,
    InformeQueryValidation,
    ListadoPagosQueryValidation,
    ModificarAsignacionValidation,
    RevisionPagoValidation,
} from "../validations/pago.validation.js";

const manejar = (nombre, mensaje, fn) => async (req, res) => {
    try {
        await fn(req, res);
    } catch (error) {
        if (error.status) return res.status(error.status).json({ message: error.message });
        console.error(`Error en ${nombre}:`, error);
        if (!res.headersSent) res.status(500).json({ message: mensaje });
    }
};

export const getMisPagos = manejar("getMisPagos", "Error interno al obtener tus pagos", async (req, res) => {
    res.status(200).json(await pagoService.getMisPagosService(req.usuario.id_usuario));
});

export const subirComprobante = async (req, res) => {
    try {
        const pago = await pagoService.subirComprobanteService(req.usuario.id_usuario, req.params.id_pago, req.file);
        registrarActividad({ tipo: "pagos", descripcion: `Subió el comprobante de transferencia del pago #${req.params.id_pago}`, req });
        res.status(200).json({ message: "Comprobante enviado. Lo revisaremos pronto.", pago });
    } catch (error) {
        if (req.file) fs.unlink(req.file.path, () => {});
        if (error.status) return res.status(error.status).json({ message: error.message });
        console.error("Error en subirComprobante:", error);
        res.status(500).json({ message: "Error interno al enviar el comprobante" });
    }
};

export const verComprobante = manejar("verComprobante", "Error interno al obtener el comprobante", async (req, res) => {
    const ruta = await pagoService.getComprobanteArchivoService(req.params.id_pago, req.usuario);
    const completa = path.resolve(ruta);
    if (!completa.startsWith(DIRECTORIO_COMPROBANTES + path.sep) || !fs.existsSync(completa)) {
        return res.status(404).json({ message: "No encontramos el archivo del comprobante." });
    }
    res.sendFile(completa);
});

export const verBoleta = manejar("verBoleta", "Error interno al generar la boleta", async (req, res) => {
    const datos = await pagoService.getDatosBoletaService(req.params.id_pago, req.usuario);
    enviarBoletaPdf(res, datos);
});

export const getPagos = manejar("getPagos", "Error interno al obtener los pagos", async (req, res) => {
    const { error, value } = ListadoPagosQueryValidation.validate(req.query);
    if (error) return res.status(400).json({ message: error.details[0].message });
    res.status(200).json(await pagoService.getPagosAdminService({ ...value, mes: req.query.mes === undefined ? undefined : value.mes }));
});

export const revisarPago = manejar("revisarPago", "Error interno al revisar el pago", async (req, res) => {
    const { error, value } = RevisionPagoValidation.validate(req.body);
    if (error) return res.status(400).json({ message: error.details[0].message });
    const pago = await pagoService.revisarPagoService(req.params.id_pago, value, req.usuario.id_usuario);
    registrarActividad({
        tipo: "pagos",
        descripcion: `${value.accion === "aprobar" ? "Confirmó" : "Rechazó el comprobante de"} el pago #${req.params.id_pago}`,
        req,
    });
    res.status(200).json({
        message: value.accion === "aprobar" ? "Pago confirmado" : "Comprobante rechazado",
        pago,
    });
});

export const getAsignaciones = manejar("getAsignaciones", "Error interno al obtener las asignaciones", async (req, res) => {
    res.status(200).json(await pagoService.getAsignacionesService());
});

export const getOpcionesAsignacion = manejar("getOpcionesAsignacion", "Error interno al obtener las opciones", async (req, res) => {
    res.status(200).json(await pagoService.getOpcionesAsignacionService());
});

export const asignarTaller = manejar("asignarTaller", "Error interno al asignar el taller", async (req, res) => {
    const { error, value } = AsignarTallerValidation.validate(req.body);
    if (error) return res.status(400).json({ message: error.details[0].message });
    const asignacion = await pagoService.asignarTallerService(value);
    registrarActividad({ tipo: "reservas", descripcion: `Asignó un taller a un usuario (asignación #${asignacion?.id_asignacion ?? "nueva"})`, req });
    res.status(201).json({ message: "Taller asignado", asignacion });
});

export const terminarAsignacion = manejar("terminarAsignacion", "Error interno al terminar la asignación", async (req, res) => {
    await pagoService.terminarAsignacionService(req.params.id_asignacion);
    registrarActividad({ tipo: "reservas", descripcion: `Terminó la asignación de taller #${req.params.id_asignacion}`, req });
    res.status(200).json({ message: "Asignación terminada" });
});

export const modificarAsignacion = manejar("modificarAsignacion", "Error interno al modificar la asignación", async (req, res) => {
    const { error, value } = ModificarAsignacionValidation.validate(req.body);
    if (error) return res.status(400).json({ message: error.details[0].message });
    await pagoService.modificarAsignacionService(req.params.id_asignacion, value);
    res.status(200).json({ message: "Asignación actualizada" });
});

export const getResumen = manejar("getResumen", "Error interno al obtener el resumen", async (req, res) => {
    res.status(200).json(await pagoService.getResumenPagosService());
});

export const verInforme = manejar("verInforme", "Error interno al generar el informe", async (req, res) => {
    const { error, value } = InformeQueryValidation.validate(req.query);
    if (error) return res.status(400).json({ message: error.details[0].message });
    enviarInformePdf(res, await pagoService.getDatosInformeService(value.mes));
});
export const iniciarWebpay = manejar("iniciarWebpay", "Error interno al iniciar el pago con tarjeta", async (req, res) => {
    res.status(200).json(await pagoService.iniciarWebpayService(req.usuario.id_usuario, req.params.id_pago));
});

export const retornoWebpay = async (req, res) => {
    const origen = { ...req.query, ...(req.body || {}) };
    const datos = {
        token_ws: origen.token_ws,
        TBK_TOKEN: origen.TBK_TOKEN,
        TBK_ORDEN_COMPRA: origen.TBK_ORDEN_COMPRA,
    };

    let resultado;
    try {
        resultado = await pagoService.confirmarWebpayService(datos);
    } catch (error) {
        console.error("Error en retornoWebpay:", error);
        resultado = { estado: "error" };
    }

    if (resultado.id_pago) {
        registrarActividad({ tipo: "pagos", descripcion: `Pago con tarjeta (Webpay) del pago #${resultado.id_pago}: ${resultado.estado}`, req });
    }

    const destino = new URL("/pagos", FRONTEND_URL);
    destino.searchParams.set("webpay", resultado.estado);
    res.redirect(303, destino.toString());
};