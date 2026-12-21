import Joi from "joi";

const HORA = /^([01]\d|2[0-3]):[0-5]\d$/;
const FECHA = /^\d{4}-\d{2}-\d{2}$/;

const texto = (min, max, etiqueta) =>
    Joi.string().trim().min(min).max(max).required().messages({
        "string.empty": `${etiqueta} es obligatorio.`,
        "string.min": `${etiqueta} debe tener al menos ${min} caracteres.`,
        "string.max": `${etiqueta} debe tener como máximo ${max} caracteres.`,
        "any.required": `${etiqueta} es obligatorio.`,
    });

export const EventoValidation = Joi.object({
    titulo: texto(3, 120, "El título"),
    descripcion: texto(10, 2000, "La descripción"),
    fecha_inicio: Joi.string().pattern(FECHA).required().messages({
        "string.pattern.base": "La fecha de inicio no es válida.",
        "any.required": "La fecha de inicio es obligatoria.",
    }),
    fecha_fin: Joi.string().pattern(FECHA).allow("", null).messages({
        "string.pattern.base": "La fecha de término no es válida.",
    }),
    hora_inicio: Joi.string().pattern(HORA).required().messages({
        "string.pattern.base": "La hora de inicio no es válida.",
        "any.required": "La hora de inicio es obligatoria.",
    }),
    hora_fin: Joi.string().pattern(HORA).required().messages({
        "string.pattern.base": "La hora de término no es válida.",
        "any.required": "La hora de término es obligatoria.",
    }),
    lugar: texto(2, 120, "El lugar"),
    estado: Joi.string().valid("proximamente", "aplazado", "terminado").default("proximamente").messages({
        "any.only": "El estado no es válido.",
    }),
    motivo_aplazo: Joi.when("estado", {
        is: "aplazado",
        then: Joi.string().trim().min(3).max(300).required(),
        otherwise: Joi.string().trim().max(300).allow("", null),
    }).messages({
        "any.required": "Escribe el motivo del aplazamiento.",
        "string.base": "Escribe el motivo del aplazamiento.",
        "string.empty": "Escribe el motivo del aplazamiento.",
        "string.min": "El motivo debe tener al menos 3 caracteres.",
        "string.max": "El motivo debe tener como máximo 300 caracteres.",
    }),
    participan_residentes: Joi.boolean().default(true),
    acepta_expositores: Joi.boolean().default(true),
    avisar: Joi.boolean().default(false),
}).unknown(false);

export const SolicitudExpositorValidation = Joi.object({
    id_evento: Joi.number().integer().positive().required().messages({
        "any.required": "Debes indicar el evento.",
        "number.base": "El evento no es válido.",
    }),
    nombre: texto(2, 60, "El nombre"),
    apellido: texto(2, 60, "El apellido"),
    email: Joi.string().trim().email({ tlds: { allow: false } }).max(120).required().messages({
        "string.email": "El correo no es válido.",
        "string.empty": "El correo es obligatorio.",
        "any.required": "El correo es obligatorio.",
    }),
    telefono: Joi.string().trim().pattern(/^\+?[0-9 ]{8,15}$/).required().messages({
        "string.pattern.base": "El teléfono no es válido.",
        "string.empty": "El teléfono es obligatorio.",
        "any.required": "El teléfono es obligatorio.",
    }),
    emprendimiento: texto(2, 80, "El nombre del emprendimiento"),
    rubro: texto(2, 80, "El rubro"),
    redes: Joi.string().trim().allow("", null).max(150).messages({
        "string.max": "Las redes o sitio web deben tener como máximo 150 caracteres.",
    }),
    descripcion: texto(20, 800, "La descripción de lo que ofrecerás"),
}).unknown(false);

export const ResolverSolicitudExpositorValidation = Joi.object({
    accion: Joi.string().valid("aprobar", "rechazar").required().messages({
        "any.only": "La acción debe ser aprobar o rechazar.",
        "any.required": "Debes indicar la acción.",
    }),
    motivo: Joi.string().trim().min(3).max(300).when("accion", {
        is: "rechazar",
        then: Joi.required(),
        otherwise: Joi.optional().allow("", null),
    }).messages({
        "any.required": "Escribe el motivo del rechazo.",
        "string.min": "El motivo debe tener al menos 3 caracteres.",
        "string.max": "El motivo debe tener como máximo 300 caracteres.",
    }),
}).unknown(false);

export const ListadoSolicitudesExpositorValidation = Joi.object({
    estado: Joi.string().valid("pendiente", "aprobada", "rechazada", "todas").default("pendiente"),
    page: Joi.number().integer().min(1).default(1),
    limit: Joi.number().integer().min(1).max(50).default(10),
}).unknown(false);