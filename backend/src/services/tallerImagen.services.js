import { AppDataSource } from "../config/configDb.js";
import TallerEntity from "../entities/taller.entity.js";
import TallerImagenEntity from "../entities/taller-imagen.entity.js";
import fs from "fs";
import path from "path";

const tallerRepository = AppDataSource.getRepository(TallerEntity);
const imagenRepository = AppDataSource.getRepository(TallerImagenEntity);

export const MAX_FOTOS_EXTRA = 5;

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

const fotosExtra = (id_taller) =>
    imagenRepository.find({ where: { id_taller }, order: { orden: "ASC", id_imagen: "ASC" } });

const armarImagenes = (taller, extras) => {
    const lista = [];
    if (taller.imagen) lista.push({ id_imagen: null, ruta: taller.imagen, principal: true });
    extras.forEach((e) => lista.push({ id_imagen: e.id_imagen, ruta: e.ruta, principal: false }));
    return lista;
};

const idValido = (valor) => {
    const n = Number(valor);
    return Number.isInteger(n) && n > 0 ? n : null;
};

export const getTallerService = async (id_taller) => {
    const taller = await tallerRepository.findOneBy({ id_taller: parseInt(id_taller) });

    if (!taller) throw { status: 404, message: "Taller no encontrado" };

    const extras = await fotosExtra(taller.id_taller);
    return { ...taller, imagenes: armarImagenes(taller, extras) };
};

export const getImagenesTallerService = async (id_taller) => {
    const id = idValido(id_taller);
    const taller = id ? await tallerRepository.findOneBy({ id_taller: id }) : null;

    if (!taller) throw { status: 404, message: "Taller no encontrado" };

    const extras = await fotosExtra(id);
    return { imagenes: armarImagenes(taller, extras), extras, maximo_extras: MAX_FOTOS_EXTRA };
};

export const agregarImagenTallerService = async (id_taller, ruta) => {
    const id = idValido(id_taller);
    const taller = id ? await tallerRepository.findOneBy({ id_taller: id }) : null;

    if (!taller) {
        borrarImagenLocal(ruta);
        throw { status: 404, message: "Taller no encontrado" };
    }

    const extras = await fotosExtra(id);

    if (extras.length >= MAX_FOTOS_EXTRA) {
        borrarImagenLocal(ruta);
        throw { status: 400, message: `Cada taller puede tener hasta ${MAX_FOTOS_EXTRA} fotos adicionales.` };
    }

    const orden = extras.length ? extras[extras.length - 1].orden + 1 : 0;
    await imagenRepository.save(imagenRepository.create({ id_taller: id, ruta, orden }));

    return await getImagenesTallerService(id);
};

export const eliminarImagenTallerService = async (id_taller, id_imagen) => {
    const idT = idValido(id_taller);
    const idI = idValido(id_imagen);
    const imagen = idT && idI ? await imagenRepository.findOneBy({ id_imagen: idI, id_taller: idT }) : null;

    if (!imagen) throw { status: 404, message: "Foto no encontrada" };

    borrarImagenLocal(imagen.ruta);
    await imagenRepository.delete(idI);

    return await getImagenesTallerService(idT);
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

    const extras = await fotosExtra(taller.id_taller);
    extras.forEach((e) => borrarImagenLocal(e.ruta));

    borrarImagenLocal(taller.imagen);
    await tallerRepository.delete(id_taller);
    return true;
};