"use strict";
import * as reservaService from "../services/reserva.services.js";
import { registrarActividad } from "../services/actividad.services.js";
import {
    CrearReservaValidation,
    CrearReservasValidation,
    DisponibilidadQueryValidation,
    ListadoReservasQueryValidation,
} from "../validations/reserva.validation.js";

export const getTaller0 = async (req, res) => {
    try {
        const taller = await reservaService.getTaller0Service();
        res.status(200).json(taller);
    } catch (error) {
        if (error.status) return res.status(error.status).json({ message: error.message });
        console.error("Error en getTaller0:", error);
        res.status(500).json({ message: "Error interno al obtener el Taller 0" });
    }
};

export const getDisponibilidad = async (req, res) => {
    try {
        const { error, value } = DisponibilidadQueryValidation.validate({ mes: req.query.mes });
        if (error) return res.status(400).json({ message: error.details[0].message });

        const disponibilidad = await reservaService.getDisponibilidadService(value.mes);
        res.status(200).json(disponibilidad);
    } catch (error) {
        if (error.status) return res.status(error.status).json({ message: error.message });
        console.error("Error en getDisponibilidad:", error);
        res.status(500).json({ message: "Error interno al obtener la disponibilidad" });
    }
};

export const crearReserva = async (req, res) => {
    try {
        if (Array.isArray(req.body?.reservas)) {
            const { error, value } = CrearReservasValidation.validate(req.body);
            if (error) return res.status(400).json({ message: error.details[0].message });

            const reservas = await reservaService.crearReservasService(req.usuario.id_usuario, value.reservas);
            registrarActividad({ tipo: "reservas", descripcion: `Reservó ${reservas.length} ${reservas.length === 1 ? "hora" : "horas"} en el Taller 0`, req });
            const mensaje = reservas.length === 1 ? "Reserva creada, falta el pago" : "Reservas creadas, falta el pago";
            return res.status(201).json({ message: mensaje, reservas });
        }

        const { error, value } = CrearReservaValidation.validate(req.body);
        if (error) return res.status(400).json({ message: error.details[0].message });

        const { acepta_politicas, ...datos } = value;
        const reserva = await reservaService.crearReservaService(req.usuario.id_usuario, datos);
        registrarActividad({ tipo: "reservas", descripcion: "Reservó una hora en el Taller 0", req });
        res.status(201).json({ message: "Reserva creada, falta el pago", reserva });
    } catch (error) {
        if (error.status) return res.status(error.status).json({ message: error.message });
        console.error("Error en crearReserva:", error);
        res.status(500).json({ message: "Error interno al crear la reserva" });
    }
};

export const cancelarReserva = async (req, res) => {
    try {
        await reservaService.cancelarReservaService(req.params.id_reserva, req.usuario.id_usuario, req.usuario.rol);
        registrarActividad({ tipo: "reservas", descripcion: `Canceló la reserva #${req.params.id_reserva} del Taller 0`, req });
        res.status(200).json({ message: "Reserva cancelada" });
    } catch (error) {
        if (error.status) return res.status(error.status).json({ message: error.message });
        console.error("Error en cancelarReserva:", error);
        res.status(500).json({ message: "Error interno al cancelar la reserva" });
    }
};

export const getMisReservas = async (req, res) => {
    try {
        const reservas = await reservaService.getMisReservasService(req.usuario.id_usuario);
        res.status(200).json(reservas);
    } catch (error) {
        console.error("Error en getMisReservas:", error);
        res.status(500).json({ message: "Error interno al obtener tus reservas" });
    }
};

export const getReservas = async (req, res) => {
    try {
        const { error, value } = ListadoReservasQueryValidation.validate(req.query);
        if (error) return res.status(400).json({ message: error.details[0].message });

        const listado = await reservaService.getReservasService(value);
        res.status(200).json(listado);
    } catch (error) {
        if (error.status) return res.status(error.status).json({ message: error.message });
        console.error("Error en getReservas:", error);
        res.status(500).json({ message: "Error interno al obtener las reservas" });
    }
};