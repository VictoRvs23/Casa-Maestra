"use strict";

export const limitarPeticiones = ({ max, ventanaMs, mensaje }) => {
    const registro = new Map();

    setInterval(() => {
        const ahora = Date.now();
        for (const [ip, { desde }] of registro) if (ahora - desde > ventanaMs) registro.delete(ip);
    }, ventanaMs).unref();

    return (req, res, next) => {
        const ahora = Date.now();
        const actual = registro.get(req.ip);

        if (!actual || ahora - actual.desde > ventanaMs) {
            registro.set(req.ip, { desde: ahora, cuenta: 1 });
            return next();
        }
        if (actual.cuenta >= max) {
            return res.status(429).json({ message: mensaje || "Demasiados intentos. Prueba más tarde." });
        }
        actual.cuenta += 1;
        next();
    };
};