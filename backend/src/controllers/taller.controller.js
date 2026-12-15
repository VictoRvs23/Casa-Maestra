"use strict";
import * as tallerService from "../services/taller.services.js";

export const getTalleres = async (req, res) => {
    try {
        const resultado = await tallerService.getTalleresService(req.query);
        res.status(200).json(resultado);
    } catch (error) {
        console.error("Error en getTalleres:", error);
        res.status(500).json({ message: "Error interno al obtener los talleres" });
    }
};

export const getTaller = async (req, res) => {
    try {
        const taller = await tallerService.getTallerService(req.params.id_taller);
        res.status(200).json(taller);
    } catch (error) {
        if (error.status) return res.status(error.status).json({ message: error.message });
        console.error("Error en getTaller:", error);
        res.status(500).json({ message: "Error interno al obtener el taller" });
    }
};

export const createTaller = async (req, res) => {
    try {
        const data = { ...req.body };

        if (req.file) {
            data.imagen = `/uploads/talleres/${req.file.filename}`;
        }

        const taller = await tallerService.createTallerService(data);

        if (!taller || !taller.id_taller) {
            return res.status(500).json({ message: "El taller no se pudo guardar correctamente." });
        }

        res.status(201).json({ message: "Taller creado", taller });
    } catch (error) {
        console.error("Error en createTaller:", error);
        res.status(500).json({ message: "Error interno al crear el taller" });
    }
};

export const updateTaller = async (req, res) => {
    try {
        const data = { ...req.body };

        if (req.file) {
            data.imagen = `/uploads/talleres/${req.file.filename}`;
        }

        const taller = await tallerService.updateTallerService(req.params.id_taller, data);

        if (!taller || !taller.id_taller) {
            return res.status(500).json({ message: "Los cambios no se pudieron guardar correctamente." });
        }

        res.status(200).json({ message: "Taller actualizado", taller });
    } catch (error) {
        if (error.status) return res.status(error.status).json({ message: error.message });
        console.error("Error en updateTaller:", error);
        res.status(500).json({ message: "Error interno al actualizar el taller" });
    }
};

export const deleteTaller = async (req, res) => {
    try {
        await tallerService.deleteTallerService(req.params.id_taller);
        res.status(200).json({ message: "Taller eliminado" });
    } catch (error) {
        if (error.status) return res.status(error.status).json({ message: error.message });
        console.error("Error en deleteTaller:", error);
        res.status(500).json({ message: "Error interno al eliminar el taller" });
    }
};
export const getImagenes = async (req, res) => {
    try {
        const resultado = await tallerService.getImagenesTallerService(req.params.id_taller);
        res.status(200).json(resultado);
    } catch (error) {
        if (error.status) return res.status(error.status).json({ message: error.message });
        console.error("Error en getImagenes:", error);
        res.status(500).json({ message: "Error interno al obtener las fotos" });
    }
};

export const agregarImagen = async (req, res) => {
    try {
        if (!req.file) {
            return res.status(400).json({ message: "Debes elegir una imagen." });
        }

        const resultado = await tallerService.agregarImagenTallerService(
            req.params.id_taller,
            `/uploads/talleres/${req.file.filename}`
        );
        res.status(201).json({ message: "Foto agregada", ...resultado });
    } catch (error) {
        if (error.status) return res.status(error.status).json({ message: error.message });
        console.error("Error en agregarImagen:", error);
        res.status(500).json({ message: "Error interno al agregar la foto" });
    }
};

export const eliminarImagen = async (req, res) => {
    try {
        const resultado = await tallerService.eliminarImagenTallerService(
            req.params.id_taller,
            req.params.id_imagen
        );
        res.status(200).json({ message: "Foto eliminada", ...resultado });
    } catch (error) {
        if (error.status) return res.status(error.status).json({ message: error.message });
        console.error("Error en eliminarImagen:", error);
        res.status(500).json({ message: "Error interno al eliminar la foto" });
    }
};