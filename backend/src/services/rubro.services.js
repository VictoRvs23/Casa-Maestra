import { In } from "typeorm";
import { AppDataSource } from "../config/configDb.js";
import RubroEntity from "../entities/rubro.entity.js";
import UsuarioEntity from "../entities/usuario.entity.js";
import fs from "fs";
import path from "path";

const rubroRepository = AppDataSource.getRepository(RubroEntity);
const usuarioRepository = AppDataSource.getRepository(UsuarioEntity);

const ROLES_ARTISTA = ["Residente", "Tallerista"];

const CAMPOS_ARTISTA = [
    "artista.id_usuario",
    "artista.nombre",
    "artista.apellido",
    "artista.nombre_usuario",
    "artista.avatar",
];

const borrarImagenLocal = (rutaImagen) => {
    if (!rutaImagen || !rutaImagen.startsWith("/uploads/rubros/")) return;

    const rutaFisica = path.resolve("." + rutaImagen);
    fs.unlink(rutaFisica, (err) => {
        if (err && err.code !== "ENOENT") {
            console.error("No se pudo borrar la imagen huérfana:", rutaFisica, err.message);
        }
    });
};

const resolverArtistas = async (ids) => {
    if (!ids || ids.length === 0) return [];

    const artistas = await usuarioRepository.find({
        where: { id_usuario: In(ids), rol: In(ROLES_ARTISTA) },
    });

    if (artistas.length !== ids.length) {
        throw {
            status: 400,
            message: "Alguno de los artistas seleccionados no existe o no es Residente ni Tallerista.",
        };
    }
    return artistas;
};

export const getRubrosService = async () => {
    return await rubroRepository.find({ order: { id_rubro: "ASC" } });
};

export const getRubroService = async (id_rubro) => {
    const rubro = await rubroRepository
        .createQueryBuilder("rubro")
        .leftJoin("rubro.artistas", "artista")
        .addSelect(CAMPOS_ARTISTA)
        .where("rubro.id_rubro = :id", { id: parseInt(id_rubro) })
        .orderBy("artista.nombre", "ASC")
        .getOne();

    if (!rubro) throw { status: 404, message: "Rubro no encontrado" };
    return rubro;
};

export const getArtistasDisponiblesService = async () => {
    return await usuarioRepository.find({
        where: { rol: In(ROLES_ARTISTA) },
        select: ["id_usuario", "nombre", "apellido", "nombre_usuario", "avatar"],
        order: { nombre: "ASC" },
    });
};

export const createRubroService = async (data) => {
    const { artistas: idsArtistas, ...resto } = data;

    const nuevoRubro = rubroRepository.create(resto);
    nuevoRubro.artistas = await resolverArtistas(idsArtistas);

    const guardado = await rubroRepository.save(nuevoRubro);
    return await getRubroService(guardado.id_rubro);
};

export const updateRubroService = async (id_rubro, data) => {
    const rubro = await rubroRepository.findOne({
        where: { id_rubro: parseInt(id_rubro) },
        relations: { artistas: true },
    });

    if (!rubro) throw { status: 404, message: "Rubro no encontrado" };

    const { artistas: idsArtistas, ...resto } = data;
    
    if (resto.imagen !== undefined && resto.imagen !== rubro.imagen) {
        borrarImagenLocal(rubro.imagen);
    }

    Object.assign(rubro, resto);

    if (idsArtistas !== undefined) {
        rubro.artistas = await resolverArtistas(idsArtistas);
    }

    await rubroRepository.save(rubro);
    return await getRubroService(id_rubro);
};

export const deleteRubroService = async (id_rubro) => {
    const rubro = await rubroRepository.findOneBy({ id_rubro: parseInt(id_rubro) });

    if (!rubro) throw { status: 404, message: "Rubro no encontrado" };

    borrarImagenLocal(rubro.imagen);
    await rubroRepository.delete(id_rubro);
    return true;
};