"use strict";
import multer from "multer";
import path from "path";
import fs from "fs";

export const DIRECTORIO_COMPROBANTES = path.resolve("private/comprobantes");

if (!fs.existsSync(DIRECTORIO_COMPROBANTES)) {
    fs.mkdirSync(DIRECTORIO_COMPROBANTES, { recursive: true });
}

const storage = multer.diskStorage({
    destination: (req, file, cb) => cb(null, DIRECTORIO_COMPROBANTES),
    filename: (req, file, cb) => {
        const ext = path.extname(file.originalname).toLowerCase();
        cb(null, `comprobante-${req.usuario?.id_usuario ?? "x"}-${Date.now()}-${Math.round(Math.random() * 1e6)}${ext}`);
    },
});

const TIPOS = ["image/jpeg", "image/png", "image/webp", "application/pdf"];

const upload = multer({
    storage,
    fileFilter: (req, file, cb) => {
        if (TIPOS.includes(file.mimetype)) return cb(null, true);
        cb(new Error("El comprobante debe ser una imagen JPG, PNG, WEBP o un PDF."), false);
    },
    limits: { fileSize: 5 * 1024 * 1024 },
}).single("comprobante");

export const subirComprobante = (req, res, next) => {
    upload(req, res, (err) => {
        if (!err) return next();
        if (err.code === "LIMIT_FILE_SIZE") {
            return res.status(400).json({ message: "El comprobante no puede superar los 5 MB." });
        }
        return res.status(400).json({ message: err.message || "No se pudo subir el comprobante." });
    });
};

export const borrarComprobante = (ruta) => {
    if (!ruta) return;
    const completa = path.resolve(ruta);
    if (!completa.startsWith(DIRECTORIO_COMPROBANTES + path.sep)) return;
    fs.unlink(completa, () => {});
};