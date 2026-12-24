"use strict";
import { Brackets } from "typeorm";
import { AppDataSource } from "../config/configDb.js";
import RegistroActividadEntity from "../entities/registroActividad.entity.js";

export const TIPOS_ACTIVIDAD = ["cuentas", "pagos", "reservas", "eventos", "soporte", "seguridad"];
export const DIAS_CONSERVACION = 90;
const MS_DIA = 24 * 60 * 60 * 1000;
const MAX_EXPORTACION = 5000;

export const enmascararIp = (ip) => {
    if (!ip) return "";
    const limpia = String(ip).replace(/^::ffff:/, "");
    if (limpia.includes(".")) {
        const partes = limpia.split(".");
        return partes.length === 4 ? `${partes[0]}.${partes[1]}.${partes[2]}.xxx` : limpia;
    }
    if (limpia.includes(":")) return `${limpia.split(":").slice(0, 3).join(":")}:xxxx`;
    return limpia;
};

const recortar = (texto, largo) => String(texto ?? "").slice(0, largo);

const nombreDe = (actor) => {
    if (!actor) return null;
    const completo = `${actor.nombre ?? ""} ${actor.apellido ?? ""}`.trim();
    return completo || actor.nombre_usuario || null;
};

export const registrarActividad = async ({ tipo, descripcion, req = null, actor = null }) => {
    try {
        const quien = actor || req?.usuario || null;
        await AppDataSource.getRepository(RegistroActividadEntity).insert({
            id_usuario: quien?.id_usuario ? parseInt(quien.id_usuario) : null,
            nombre_actor: recortar(nombreDe(quien), 120) || null,
            rol_actor: recortar(quien?.rol, 20) || null,
            tipo,
            descripcion: recortar(descripcion, 300),
            ip: recortar(req?.ip, 60) || null,
        });
    } catch (error) {
        console.error("No se pudo registrar la actividad:", error.message);
    }
};

const aplicarFiltros = (qb, { tipo, busqueda, dias }) => {
    if (TIPOS_ACTIVIDAD.includes(tipo)) qb.andWhere("a.tipo = :tipo", { tipo });
    if (dias) qb.andWhere("a.created_at >= :desde", { desde: new Date(Date.now() - dias * MS_DIA) });
    const texto = String(busqueda ?? "").trim().replace(/[\\%_]/g, (c) => `\\${c}`);
    if (texto) {
        qb.andWhere(
            new Brackets((w) => {
                w.where("a.nombre_actor ILIKE :texto", { texto: `%${texto}%` }).orWhere("a.descripcion ILIKE :texto");
            })
        );
    }
    return qb;
};

const aFila = (r) => ({
    id_registro: r.id_registro,
    created_at: r.created_at,
    nombre_actor: r.nombre_actor,
    rol_actor: r.rol_actor,
    tipo: r.tipo,
    descripcion: r.descripcion,
    ip: enmascararIp(r.ip),
});

export const getActividadService = async ({ tipo, busqueda, dias, page = 1, limit = 10 }) => {
    const qb = AppDataSource.getRepository(RegistroActividadEntity)
        .createQueryBuilder("a")
        .orderBy("a.created_at", "DESC")
        .addOrderBy("a.id_registro", "DESC");
    aplicarFiltros(qb, { tipo, busqueda, dias });

    const [filas, total] = await qb
        .skip((page - 1) * limit)
        .take(limit)
        .getManyAndCount();

    return {
        registros: filas.map(aFila),
        total,
        page,
        totalPages: Math.max(1, Math.ceil(total / limit)),
    };
};

export const getActividadRecienteService = async (limite = 7) => {
    const filas = await AppDataSource.getRepository(RegistroActividadEntity).find({
        order: { created_at: "DESC", id_registro: "DESC" },
        take: limite,
    });
    return filas.map(aFila);
};

export const celdaCsv = (valor) => {
    let texto = String(valor ?? "");
    if (/^[=+\-@\t\r]/.test(texto)) texto = `'${texto}`;
    return `"${texto.replace(/"/g, '""')}"`;
};

export const exportarActividadService = async (filtros) => {
    const qb = AppDataSource.getRepository(RegistroActividadEntity)
        .createQueryBuilder("a")
        .orderBy("a.created_at", "DESC")
        .addOrderBy("a.id_registro", "DESC")
        .take(MAX_EXPORTACION);
    aplicarFiltros(qb, filtros);
    const filas = await qb.getMany();

    const encabezado = ["Fecha", "Persona", "Rol", "Tipo", "Descripción", "IP"].map(celdaCsv).join(";");
    const lineas = filas.map((r) =>
        [
            new Date(r.created_at).toLocaleString("es-CL", { timeZone: "America/Santiago" }),
            r.nombre_actor || "Sistema",
            r.rol_actor || "",
            r.tipo,
            r.descripcion,
            enmascararIp(r.ip),
        ]
            .map(celdaCsv)
            .join(";")
    );
    return `\uFEFF${[encabezado, ...lineas].join("\r\n")}`;
};

export const purgarActividadAntigua = async () => {
    const limite = new Date(Date.now() - DIAS_CONSERVACION * MS_DIA);
    await AppDataSource.getRepository(RegistroActividadEntity)
        .createQueryBuilder()
        .delete()
        .where("created_at < :limite", { limite })
        .execute();
};

export const iniciarLimpiezaActividad = () => {
    const limpiar = () => purgarActividadAntigua().catch((error) => console.error("Error al limpiar el registro de actividad:", error.message));
    setTimeout(limpiar, 60 * 1000).unref();
    setInterval(limpiar, MS_DIA).unref();
};
