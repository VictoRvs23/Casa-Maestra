"use strict";
import multer from "multer";
import path from "path";
import fs from "fs";

const UPLOAD_DIR = path.resolve("uploads/eventos");

if (!fs.existsSync(UPLOAD_DIR)) {
    fs.mkdirSync(UPLOAD_DIR, { recursive: true });
}

const storage = multer.diskStorage({
    destination: (req, file, cb) => cb(null, UPLOAD_DIR),
    filename: (req, file, cb) => {
        const ext = path.extname(file.originalname);
        const nombreUnico = `evento-${Date.now()}-${Math.round(Math.random() * 1e6)}${ext}`;
        cb(null, nombreUnico);
    },
});

const fileFilter = (req, file, cb) => {
    const tiposPermitidos = ["image/jpeg", "image/png", "image/webp"];
    if (tiposPermitidos.includes(file.mimetype)) {
        cb(null, true);
    } else {
        cb(new Error("Solo se permiten imágenes JPG, PNG o WEBP."), false);
    }
};

export const uploadImagenEvento = multer({
    storage,
    fileFilter,
    limits: { fileSize: 5 * 1024 * 1024 },
});

export const borrarImagenEvento = async (ruta) => {
    if (!ruta || !String(ruta).startsWith("/uploads/eventos/")) return;
    try {
        await fs.promises.unlink(path.resolve(String(ruta).slice(1)));
    } catch (error) {
        if (error.code !== "ENOENT") console.error("No se pudo borrar la imagen del evento:", error.message);
    }
};