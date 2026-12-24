"use strict";
import Joi from "joi";
import { TIPOS_ACTIVIDAD } from "../services/actividad.services.js";

export const ResumenQueryValidation = Joi.object({
    dias: Joi.number().valid(1, 7, 30).default(7),
});

export const ActividadQueryValidation = Joi.object({
    tipo: Joi.string().valid(...TIPOS_ACTIVIDAD).allow("").optional(),
    busqueda: Joi.string().trim().max(100).allow("").optional(),
    dias: Joi.number().valid(1, 7, 30, 90).allow("").optional(),
    page: Joi.number().integer().min(1).default(1),
    limit: Joi.number().integer().min(1).max(50).default(10),
});
