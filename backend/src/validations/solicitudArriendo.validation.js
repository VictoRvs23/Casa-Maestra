import Joi from "joi";

const rutValido = (valor, helpers) => {
    const limpio = String(valor).replace(/[.\s-]/g, "").toUpperCase();
    if (!/^\d{7,8}[0-9K]$/.test(limpio)) return helpers.error("any.invalid");

    const cuerpo = limpio.slice(0, -1);
    const dv = limpio.slice(-1);
    let suma = 0;
    let multiplo = 2;
    for (let i = cuerpo.length - 1; i >= 0; i--) {
        suma += Number(cuerpo[i]) * multiplo;
        multiplo = multiplo === 7 ? 2 : multiplo + 1;
    }
    const resto = 11 - (suma % 11);
    const esperado = resto === 11 ? "0" : resto === 10 ? "K" : String(resto);
    if (dv !== esperado) return helpers.error("any.invalid");

    return `${cuerpo}-${dv}`;
};

const texto = (min, max, etiqueta) =>
    Joi.string().trim().min(min).max(max).required().messages({
        "string.empty": `${etiqueta} es obligatorio.`,
        "string.min": `${etiqueta} debe tener al menos ${min} caracteres.`,
        "string.max": `${etiqueta} debe tener como máximo ${max} caracteres.`,
        "any.required": `${etiqueta} es obligatorio.`,
    });

export const CrearSolicitudArriendoValidation = Joi.object({
    id_taller: Joi.number().integer().positive().required().messages({
        "any.required": "Debes indicar el taller.",
        "number.base": "El taller no es válido.",
    }),
    mes_inicio: Joi.string()
        .pattern(/^\d{4}-(0[1-9]|1[0-2])$/)
        .required()
        .messages({
            "string.pattern.base": "El mes de inicio debe tener formato YYYY-MM.",
            "any.required": "El mes de inicio es obligatorio.",
        }),
    meses: Joi.number().integer().min(1).max(12).required().messages({
        "number.min": "Debes arrendar al menos 1 mes.",
        "number.max": "Puedes arrendar hasta 12 meses seguidos.",
        "any.required": "La cantidad de meses es obligatoria.",
    }),
    nombre: texto(2, 60, "El nombre"),
    apellido: texto(2, 60, "El apellido"),
    rut: Joi.string().trim().required().custom(rutValido).messages({
        "any.invalid": "El RUT no es válido.",
        "string.empty": "El RUT es obligatorio.",
        "any.required": "El RUT es obligatorio.",
    }),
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
    rubro: texto(2, 80, "El rubro"),
    redes: Joi.string().trim().allow("", null).max(150).messages({
        "string.max": "Las redes o sitio web deben tener como máximo 150 caracteres.",
    }),
    descripcion: texto(20, 800, "El motivo"),
}).unknown(false);

export const ResolverSolicitudValidation = Joi.object({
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

export const ListadoSolicitudesQueryValidation = Joi.object({
    estado: Joi.string().valid("pendiente", "aprobada", "rechazada", "todas").default("pendiente"),
    page: Joi.number().integer().min(1).default(1),
    limit: Joi.number().integer().min(1).max(50).default(10),
}).unknown(false);