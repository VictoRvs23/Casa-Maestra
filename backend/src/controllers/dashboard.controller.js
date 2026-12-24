"use strict";
import { getResumenDashboardService } from "../services/dashboard.services.js";
import { getActividadService, exportarActividadService } from "../services/actividad.services.js";
import { ResumenQueryValidation, ActividadQueryValidation } from "../validations/dashboard.validation.js";

const manejar = (nombre, mensaje, fn) => async (req, res) => {
    try {
        await fn(req, res);
    } catch (error) {
        if (error.status) return res.status(error.status).json({ message: error.message });
        console.error(`Error en ${nombre}:`, error);
        res.status(500).json({ message: mensaje });
    }
};

export const getResumen = manejar("getResumen", "Error interno al obtener el resumen del dashboard", async (req, res) => {
    const { error, value } = ResumenQueryValidation.validate(req.query);
    if (error) return res.status(400).json({ message: "El rango debe ser hoy, 7 o 30 días." });
    res.status(200).json(await getResumenDashboardService({ dias: value.dias }));
});

export const getActividad = manejar("getActividad", "Error interno al obtener el registro de actividad", async (req, res) => {
    const { error, value } = ActividadQueryValidation.validate(req.query);
    if (error) return res.status(400).json({ message: error.details[0].message });
    res.status(200).json(await getActividadService({ ...value, dias: value.dias || undefined }));
});

export const exportarActividad = manejar("exportarActividad", "Error interno al exportar el registro", async (req, res) => {
    const { error, value } = ActividadQueryValidation.validate(req.query);
    if (error) return res.status(400).json({ message: error.details[0].message });
    const csv = await exportarActividadService({ ...value, dias: value.dias || undefined });
    res.setHeader("Content-Type", "text/csv; charset=utf-8");
    res.setHeader("Content-Disposition", 'attachment; filename="registro-actividad.csv"');
    res.status(200).send(csv);
});
