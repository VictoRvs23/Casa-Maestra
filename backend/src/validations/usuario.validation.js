import Joi from "joi";

const ROLES_VALIDOS = ["Fundador/a", "Cliente", "Admin", "Residente", "Tallerista"];

const correo = () => Joi.string().email().pattern(/^[^A-Z]+$/);
const mensajesCorreo = {
    "string.email": "El correo electrónico debe ser válido.",
    "string.empty": "El correo es obligatorio.",
    "string.pattern.base": "El correo debe estar escrito en minúsculas.",
    "any.required": "El correo es obligatorio.",
};

const telefono = () => Joi.string().length(9).pattern(/^9[0-9]{8}$/);
const mensajesTelefono = {
    "string.empty": "El teléfono es obligatorio.",
    "string.length": "El número debe tener 9 dígitos.",
    "string.pattern.base": "El número debe comenzar con 9 (Ej: 9 12345678).",
};

export const RegistroValidation = Joi.object({
    nombre_usuario: Joi.string()
    .min(3)
    .max(50)
    .required()
    .messages({
        "string.empty": "El nombre de usuario es obligatorio.",
        "string.min": "El nombre de usuario debe tener al menos 3 caracteres.",
        "string.max": "El nombre de usuario debe tener maximo 50 caracteres.",
        "any.required": "El nombre de usuario es obligatorio."
    }),
    nombre: Joi.string()
    .min(3)
    .max(50)
    .required()
    .messages({
        "string.empty": "El nombre es obligatorio.",
        "string.min": "El nombre debe tener al menos 3 caracteres.",
        "string.max": "El nombre debe tener maximo 50 caracteres.",
        "any.required": "El nombre es obligatorio."
    }),
    apellido: Joi.string()
    .min(3)
    .max(50)
    .required()
    .messages({
        "string.empty": "El apellido es obligatorio.",
        "string.min": "El apellido debe tener al menos 3 caracteres.",
        "string.max": "El apellido debe tener maximo 50 caracteres.",
        "any.required": "El apellido es obligatorio"
    }),
    email: correo()
    .required()
    .messages(mensajesCorreo),
    contraseña: Joi.string()
    .min(6)
    .required()
    .messages({
        "string.min": "La contraseña debe tener al menos 6 caracteres.",
        "any.required": "La contraseña es obligatoria."
    }),
    telefono: telefono()
    .required()
    .messages({ ...mensajesTelefono, "any.required": "El teléfono es obligatorio." }),
    rol: Joi.string()
    .valid(
        "Fundador/a", "Cliente", "Admin", "Residente", "Tallerista"
    )
    .optional()
}).unknown(false);

export const CrearUsuarioValidation = RegistroValidation.keys({
    contraseña: Joi.string()
    .min(8)
    .max(72)
    .required()
    .messages({
        "string.empty": "La contraseña es obligatoria.",
        "string.min": "La contraseña debe tener al menos 8 caracteres.",
        "string.max": "La contraseña debe tener maximo 72 caracteres.",
        "any.required": "La contraseña es obligatoria."
    }),
    rol: Joi.string()
    .valid("Fundador/a", "Cliente", "Admin", "Residente", "Tallerista")
    .required()
    .messages({
        "any.only": "El rol elegido no es válido.",
        "any.required": "El rol es obligatorio."
    }),
});

export const LoginValidation = Joi.object({
    email: correo()
    .required()
    .messages(mensajesCorreo),
    contraseña: Joi.string()
    .min(6)
    .required()
    .messages({
        "string.min": "La contraseña debe tener al menos 6 caracteres.",
        "any.required": "La contraseña es obligatoria."
    }),
}).unknown(false);

export const OlvideClaveValidation = Joi.object({
    email: correo()
    .required()
    .messages(mensajesCorreo),
}).unknown(false);

export const RestablecerClaveValidation = Joi.object({
    token: Joi.string()
    .hex()
    .length(64)
    .required()
    .messages({
        "string.length": "El enlace no es válido.",
        "string.hex": "El enlace no es válido.",
        "any.required": "El enlace no es válido.",
    }),
    contraseña: Joi.string()
    .min(8)
    .max(72)
    .required()
    .messages({
        "string.empty": "La contraseña es obligatoria.",
        "string.min": "La contraseña debe tener al menos 8 caracteres.",
        "string.max": "La contraseña debe tener maximo 72 caracteres.",
        "any.required": "La contraseña es obligatoria.",
    }),
}).unknown(false);

const fechaNacimiento = (valor, helpers) => {
    if (valor === "" || valor === null) return valor;
    if (!/^\d{4}-\d{2}-\d{2}$/.test(valor) || new Date(`${valor}T00:00:00Z`).toISOString().slice(0, 10) !== valor) {
        return helpers.message("La fecha de nacimiento no es válida.");
    }
    if (valor < "1900-01-01" || valor > new Date().toISOString().slice(0, 10)) {
        return helpers.message("La fecha de nacimiento no es válida.");
    }
    return valor;
};

export const ActualizarUsuarioValidation = Joi.object({
    nombre_usuario: Joi.string().min(3).max(50).messages({
        "string.empty": "El nombre de usuario es obligatorio.",
        "string.min": "El nombre de usuario debe tener al menos 3 caracteres.",
        "string.max": "El nombre de usuario debe tener maximo 50 caracteres.",
    }),
    nombre: Joi.string().min(3).max(50).messages({
        "string.empty": "El nombre es obligatorio.",
        "string.min": "El nombre debe tener al menos 3 caracteres.",
        "string.max": "El nombre debe tener maximo 50 caracteres.",
    }),
    apellido: Joi.string().min(3).max(50).messages({
        "string.empty": "El apellido es obligatorio.",
        "string.min": "El apellido debe tener al menos 3 caracteres.",
        "string.max": "El apellido debe tener maximo 50 caracteres.",
    }),
    email: correo().messages(mensajesCorreo),
    telefono: telefono().messages(mensajesTelefono),
    fecha_nacimiento: Joi.string().allow("", null).custom(fechaNacimiento),
    rol: Joi.string().valid(...ROLES_VALIDOS).messages({
        "any.only": "El rol elegido no es válido.",
    }),
    tambien_residente: Joi.boolean().messages({
        "boolean.base": "El valor de residente no es válido.",
    }),
})
    .min(1)
    .unknown(false)
    .messages({
        "object.min": "No enviaste ningún dato para actualizar.",
        "object.unknown": "Hay campos que no se pueden modificar.",
    });