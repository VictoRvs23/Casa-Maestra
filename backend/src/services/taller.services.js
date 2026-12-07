import { AppDataSource } from "../config/configDb.js";
import TallerEntity from "../entities/taller.entity.js";
import fs from "fs";
import path from "path";

const tallerRepository = AppDataSource.getRepository(TallerEntity);

const borrarImagenLocal = (rutaImagen) => {
    if (!rutaImagen || !rutaImagen.startsWith("/uploads/talleres/")) return;

    const rutaFisica = path.resolve("." + rutaImagen);
    fs.unlink(rutaFisica, (err) => {
        if (err && err.code !== "ENOENT") {
            console.error("No se pudo borrar la imagen huérfana:", rutaFisica, err.message);
        }
    });
};

export const getTalleresService = async (query = {}) => {
    const { tipo_arriendo, disponible, busqueda, page = 1, limit = 6 } = query;

    const qb = tallerRepository.createQueryBuilder("taller")
        .orderBy("taller.id_taller", "ASC");

    if (tipo_arriendo) {
        qb.andWhere("taller.tipo_arriendo = :tipo_arriendo", { tipo_arriendo });
    }

    if (disponible !== undefined && disponible !== "") {
        qb.andWhere("taller.disponible = :disponible", { disponible: disponible === "true" || disponible === true });
    }

    if (busqueda) {
        qb.andWhere("taller.nombre ILIKE :busqueda", { busqueda: `%${busqueda}%` });
    }

    const pageNum = parseInt(page) || 1;
    const limitNum = parseInt(limit) || 6;

    qb.skip((pageNum - 1) * limitNum).take(limitNum);

    const [talleres, total] = await qb.getManyAndCount();

    return {
        talleres,
        total,
        page: pageNum,
        totalPages: Math.ceil(total / limitNum),
    };
};

export const getTallerService = async (id_taller) => {
    const taller = await tallerRepository.findOneBy({ id_taller: parseInt(id_taller) });

    if (!taller) throw { status: 404, message: "Taller no encontrado" };
    return taller;
};

export const createTallerService = async (data) => {
    const nuevoTaller = tallerRepository.create(data);
    return await tallerRepository.save(nuevoTaller);
};

export const updateTallerService = async (id_taller, data) => {
    const taller = await tallerRepository.findOneBy({ id_taller: parseInt(id_taller) });

    if (!taller) throw { status: 404, message: "Taller no encontrado" };

    if (data.imagen !== undefined && data.imagen !== taller.imagen) {
        borrarImagenLocal(taller.imagen);
    }

    await tallerRepository.update(id_taller, data);
    return await tallerRepository.findOneBy({ id_taller: parseInt(id_taller) });
};

export const deleteTallerService = async (id_taller) => {
    const taller = await tallerRepository.findOneBy({ id_taller: parseInt(id_taller) });

    if (!taller) throw { status: 404, message: "Taller no encontrado" };

    borrarImagenLocal(taller.imagen);
    await tallerRepository.delete(id_taller);
    return true;
};