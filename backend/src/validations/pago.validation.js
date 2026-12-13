"use strict";
import Joi from "joi";

const fecha = Joi.string()
    .pattern(/^\d{4}-\d{2}-\d{2}$/)
    .messages({ "string.pattern.base": "La fecha debe tener el formato AAAA-MM-DD." });

export const AsignarTallerValidation = Joi.object({
    id_usuario: Joi.number().integer().positive().required().messages({
        "any.required": "Elige a la persona residente.",
    }),
    id_taller: Joi.number().integer().positive().required().messages({
        "any.required": "Elige un taller.",
    }),
    monto_mensual: Joi.number().integer().min(1).max(100000000).messages({
        "number.min": "El monto mensual debe ser mayor a 0.",
    }),
    dia_vencimiento: Joi.number().integer().min(1).max(31).required().messages({
        "number.min": "El día de vencimiento debe estar entre 1 y 31.",
        "number.max": "El día de vencimiento debe estar entre 1 y 31.",
        "any.required": "Indica el día de vencimiento.",
    }),
    fecha_inicio: fecha.required().messages({ "any.required": "Indica la fecha de inicio." }),
    repartir: Joi.boolean().default(false),
}).unknown(false);

export const ModificarAsignacionValidation = Joi.object({
    monto_mensual: Joi.number().integer().min(1).max(100000000).messages({
        "number.min": "El monto mensual debe ser mayor a 0.",
        "number.base": "El monto mensual debe ser un número.",
    }),
    dia_vencimiento: Joi.number().integer().min(1).max(31).messages({
        "number.min": "El día de vencimiento debe estar entre 1 y 31.",
        "number.max": "El día de vencimiento debe estar entre 1 y 31.",
    }),
})
    .or("monto_mensual", "dia_vencimiento")
    .messages({ "object.missing": "Indica qué quieres cambiar." })
    .unknown(false);

export const RevisionPagoValidation = Joi.object({
    accion: Joi.string().valid("aprobar", "rechazar").required(),
    motivo: Joi.when("accion", {
        is: "rechazar",
        then: Joi.string().trim().min(3).max(200).required().messages({
            "any.required": "Escribe el motivo del rechazo.",
            "string.empty": "Escribe el motivo del rechazo.",
            "string.min": "El motivo es demasiado corto.",
        }),
        otherwise: Joi.any().strip(),
    }),
}).unknown(false);

export const ListadoPagosQueryValidation = Joi.object({
    mes: Joi.string().pattern(/^\d{4}-\d{2}$/).allow(""),
    tipo: Joi.string().valid("taller_mensual", "taller0").default("taller_mensual"),
    estado: Joi.string().valid("", "pendiente", "por_revisar", "pagado", "vencido", "cancelado").default(""),
    q: Joi.string().trim().max(60).allow("").default(""),
    page: Joi.number().integer().min(1).default(1),
    limit: Joi.number().integer().min(1).max(50).default(10),
});

export const InformeQueryValidation = Joi.object({
    mes: Joi.string()
        .pattern(/^\d{4}-(0[1-9]|1[0-2])$/)
        .required()
        .messages({
            "string.pattern.base": "El mes debe tener el formato AAAA-MM.",
            "any.required": "Indica el mes del informe.",
        }),
}).unknown(false);