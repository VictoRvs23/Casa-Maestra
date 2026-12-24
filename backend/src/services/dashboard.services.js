"use strict";
import { In, MoreThanOrEqual } from "typeorm";
import { AppDataSource } from "../config/configDb.js";
import UsuarioEntity from "../entities/usuario.entity.js";
import SolicitudArriendoEntity from "../entities/solicitudArriendo.entity.js";
import SolicitudExpositorEntity from "../entities/solicitudExpositor.entity.js";
import PagoEntity from "../entities/pago.entity.js";
import TicketEntity from "../entities/ticket.entity.js";
import { getActividadRecienteService } from "./actividad.services.js";

export const MINUTOS_EN_LINEA = 5;
const MS_DIA = 24 * 60 * 60 * 1000;
const SEMANAS = 8;
const RANGOS = [1, 7, 30];

const inicioRango = (dias) => {
    const ahora = new Date();
    if (dias === 1) return new Date(ahora.getFullYear(), ahora.getMonth(), ahora.getDate());
    return new Date(ahora.getTime() - dias * MS_DIA);
};

const nuevosPorSemana = async (usuarioRepo) => {
    const ahora = Date.now();
    const semana = 7 * MS_DIA;
    const filas = await usuarioRepo.find({
        where: { created_at: MoreThanOrEqual(new Date(ahora - SEMANAS * semana)) },
        select: ["id_usuario", "created_at"],
    });

    const cuentas = Array(SEMANAS).fill(0);
    filas.forEach((f) => {
        const antiguedad = Math.floor((ahora - new Date(f.created_at).getTime()) / semana);
        if (antiguedad >= 0 && antiguedad < SEMANAS) cuentas[SEMANAS - 1 - antiguedad] += 1;
    });

    return cuentas.map((n, i) => {
        const esActual = i === SEMANAS - 1;
        const inicio = new Date(ahora - (SEMANAS - i) * semana);
        return {
            semana: esActual ? "Esta" : inicio.toLocaleDateString("es-CL", { day: "numeric", month: "short", timeZone: "America/Santiago" }),
            nuevos: n,
        };
    });
};

export const getResumenDashboardService = async ({ dias = 7 } = {}) => {
    const rango = RANGOS.includes(dias) ? dias : 7;
    const ahora = new Date();
    const desde = inicioRango(rango);
    const desdePrevio = new Date(desde.getTime() - (ahora.getTime() - desde.getTime()));
    const limiteEnLinea = new Date(ahora.getTime() - MINUTOS_EN_LINEA * 60 * 1000);

    const usuarioRepo = AppDataSource.getRepository(UsuarioEntity);

    const [total, desactivadas, nuevos, nuevosPrevios, tambienResidentes, enLinea, enLineaLista, roles, semanas, actividad] =
        await Promise.all([
            usuarioRepo.count(),
            usuarioRepo.count({ where: { activo: false } }),
            usuarioRepo.count({ where: { created_at: MoreThanOrEqual(desde) } }),
            usuarioRepo
                .createQueryBuilder("u")
                .where("u.created_at >= :previo AND u.created_at < :desde", { previo: desdePrevio, desde })
                .getCount(),
            usuarioRepo.count({ where: { tambien_residente: true } }),
            usuarioRepo.createQueryBuilder("u").where("u.activo = true AND u.ultima_actividad >= :limite", { limite: limiteEnLinea }).getCount(),
            usuarioRepo
                .createQueryBuilder("u")
                .select(["u.id_usuario", "u.nombre", "u.apellido", "u.rol", "u.avatar", "u.ultima_actividad"])
                .where("u.activo = true AND u.ultima_actividad >= :limite", { limite: limiteEnLinea })
                .orderBy("u.ultima_actividad", "DESC")
                .take(8)
                .getMany(),
            usuarioRepo.createQueryBuilder("u").select("u.rol", "rol").addSelect("COUNT(*)", "n").groupBy("u.rol").getRawMany(),
            nuevosPorSemana(usuarioRepo),
            getActividadRecienteService(7),
        ]);

    const [solicitudesArriendo, solicitudesExpositor, pagosPorRevisar, ticketsAbiertos] = await Promise.all([
        AppDataSource.getRepository(SolicitudArriendoEntity).count({ where: { estado: "pendiente" } }),
        AppDataSource.getRepository(SolicitudExpositorEntity).count({ where: { estado: "pendiente" } }),
        AppDataSource.getRepository(PagoEntity).count({ where: { estado: "por_revisar" } }),
        AppDataSource.getRepository(TicketEntity).count({ where: { estado: In(["Abierto"]) } }),
    ]);

    const pendientes = [
        { clave: "solicitudes_arriendo", titulo: "Solicitudes de arriendo", detalle: "Esperan tu respuesta", n: solicitudesArriendo, ruta: "/pagos?pestana=solicitudes" },
        { clave: "solicitudes_expositor", titulo: "Solicitudes de expositor", detalle: "Esperan tu respuesta", n: solicitudesExpositor, ruta: "/eventos/gestionar?pestana=solicitudes" },
        { clave: "pagos", titulo: "Pagos por revisar", detalle: "Transferencias con comprobante", n: pagosPorRevisar, ruta: "/pagos" },
        { clave: "tickets", titulo: "Tickets de soporte abiertos", detalle: "Sin responder", n: ticketsAbiertos, ruta: "/soporte?tab=tickets" },
    ];

    return {
        rango,
        generado: ahora,
        minutos_en_linea: MINUTOS_EN_LINEA,
        kpis: {
            en_linea: enLinea,
            nuevos,
            nuevos_previos: nuevosPrevios,
            total,
            desactivadas,
            por_atender: pendientes.reduce((suma, p) => suma + p.n, 0),
        },
        en_linea: enLineaLista,
        roles: roles.map((r) => ({ rol: r.rol, n: Number(r.n) })),
        tambien_residentes: tambienResidentes,
        semanas,
        pendientes,
        actividad,
    };
};
