"use strict";
import * as rubroService from "../services/rubro.services.js";

const parseArtistas = (valor) => {
    if (valor === undefined) return undefined;
    if (valor === "") return [];
    return [...new Set(valor.split(",").map(Number))];
};

export const getRubros = async (req, res) => {
    try {
        const rubros = await rubroService.getRubrosService();
        res.status(200).json({ rubros });
    } catch (error) {
        console.error("Error en getRubros:", error);
        res.status(500).json({ message: "Error interno al obtener los rubros" });
    }
};

export const getRubro = async (req, res) => {
    try {
        const rubro = await rubroService.getRubroService(req.params.id_rubro);
        res.status(200).json(rubro);
    } catch (error) {
        if (error.status) return res.status(error.status).json({ message: error.message });
        console.error("Error en getRubro:", error);
        res.status(500).json({ message: "Error interno al obtener el rubro" });
    }
};

export const getArtistasDisponibles = async (req, res) => {
    try {
        const artistas = await rubroService.getArtistasDisponiblesService();
        res.status(200).json({ artistas });
    } catch (error) {
        console.error("Error en getArtistasDisponibles:", error);
        res.status(500).json({ message: "Error interno al obtener los artistas" });
    }
};

export const createRubro = async (req, res) => {
    try {
        const data = { ...req.body };
        data.artistas = parseArtistas(data.artistas);

        if (req.file) {
            data.imagen = `/uploads/rubros/${req.file.filename}`;
        }

        const rubro = await rubroService.createRubroService(data);
        res.status(201).json({ message: "Rubro creado", rubro });
    } catch (error) {
        if (error.status) return res.status(error.status).json({ message: error.message });
        console.error("Error en createRubro:", error);
        res.status(500).json({ message: "Error interno al crear el rubro" });
    }
};

export const updateRubro = async (req, res) => {
    try {
        const data = { ...req.body };
        data.artistas = parseArtistas(data.artistas);

        if (req.file) {
            data.imagen = `/uploads/rubros/${req.file.filename}`;
        }

        const rubro = await rubroService.updateRubroService(req.params.id_rubro, data);
        res.status(200).json({ message: "Rubro actualizado", rubro });
    } catch (error) {
        if (error.status) return res.status(error.status).json({ message: error.message });
        console.error("Error en updateRubro:", error);
        res.status(500).json({ message: "Error interno al actualizar el rubro" });
    }
};

export const deleteRubro = async (req, res) => {
    try {
        await rubroService.deleteRubroService(req.params.id_rubro);
        res.status(200).json({ message: "Rubro eliminado" });
    } catch (error) {
        if (error.status) return res.status(error.status).json({ message: error.message });
        console.error("Error en deleteRubro:", error);
        res.status(500).json({ message: "Error interno al eliminar el rubro" });
    }
};