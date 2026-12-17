import { AppDataSource } from "../config/configDb.js";
import { In } from "typeorm";
import ReservaEntity from "../entities/reserva.entity.js";
import AgendaEntity from "../entities/agenda.entity.js";
import TallerEntity from "../entities/taller.entity.js";
import {
    ahoraEnChile,
    aHora,
    aMinutos,
    diaSemanaDe,
    esFechaValida,
    estadoDeLasHoras,
    fechasDelMes,
    normalizarHora,
    validarRango,
    DIAS_HABILES_PARA_CANCELAR,
    diasHabilesDeAnticipacion,
} from "../helpers/horarios.helper.js";
import {
    detalleReserva,
    notificarReservaCancelada,
    notificarStaffReservaNueva,
    notificarStaffReservaCancelada,
} from "./notificacion.eventos.js";
import { crearNotificacionService } from "./notificacion.services.js";
import { cancelarPagosDeReservaService, crearPagosDeReservaService, vencerReservasTaller0Service } from "./pago.services.js";

const reservaRepository = AppDataSource.getRepository(ReservaEntity);
const agendaRepository = AppDataSource.getRepository(AgendaEntity);
const tallerRepository = AppDataSource.getRepository(TallerEntity);

export const VERSION_POLITICAS = "2026-S2";
const ESTADOS_QUE_OCUPAN = ["confirmada", "pendiente_pago"];

const liberarVencidas = async () => {
    try {
        await vencerReservasTaller0Service();
    } catch (error) {
        console.error("No se pudieron liberar las reservas vencidas:", error.message);
    }
};

const simplificar = (reservas) =>
    reservas.map((r) => ({ hora_inicio: normalizarHora(r.hora_inicio), hora_fin: normalizarHora(r.hora_fin) }));

const bloquesSimples = (bloques) =>
    bloques.map((b) => ({
        dia_semana: b.dia_semana,
        hora_inicio: normalizarHora(b.hora_inicio),
        hora_fin: normalizarHora(b.hora_fin),
    }));

export const getTaller0Service = async () => {
    const taller = await tallerRepository.findOneBy({ tipo_arriendo: "por_hora" });
    if (!taller) throw { status: 404, message: "El Taller 0 aún no está creado." };
    return taller;
};

export const getDisponibilidadService = async (mes) => {
    await liberarVencidas();
    const taller = await getTaller0Service();
    const fechas = fechasDelMes(mes);

    const bloques = bloquesSimples(
        await agendaRepository.find({
            where: { taller: { id_taller: taller.id_taller }, activo: true },
        })
    );

    const reservas = await reservaRepository
        .createQueryBuilder("r")
        .where("r.id_taller = :id", { id: taller.id_taller })
        .andWhere("r.estado IN (:...estados)", { estados: ESTADOS_QUE_OCUPAN })
        .andWhere("r.fecha BETWEEN :desde AND :hasta", { desde: fechas[0], hasta: fechas[fechas.length - 1] })
        .getMany();

    const ahora = ahoraEnChile();

    const dias = fechas.map((fecha) => {
        const delDia = bloques.filter((b) => b.dia_semana === diaSemanaDe(fecha));
        const reservasDelDia = simplificar(reservas.filter((r) => r.fecha === fecha));
        const horas = estadoDeLasHoras({ fecha, bloques: delDia, reservas: reservasDelDia, ahora });
        return { fecha, abierto: horas.length > 0, horas };
    });

    return { id_taller: taller.id_taller, precio: taller.precio, disponible: taller.disponible, mes, dias };
};

export const MAX_HORAS_POR_CONFIRMACION = 8;

export const crearReservasService = async (id_usuario, items) => {
    const taller = await getTaller0Service();

    if (!taller.disponible) {
        throw { status: 409, message: "El Taller 0 no está disponible por ahora." };
    }
    if (!items || items.length === 0) {
        throw { status: 400, message: "Debes elegir al menos una hora." };
    }
    for (const it of items) {
        if (!esFechaValida(it.fecha)) throw { status: 400, message: "La fecha no es válida." };
    }

    await liberarVencidas();

    const totalHoras = items.reduce((suma, it) => suma + (aMinutos(it.hora_fin) - aMinutos(it.hora_inicio)) / 60, 0);
    if (totalHoras > MAX_HORAS_POR_CONFIRMACION) {
        throw {
            status: 400,
            message: `Puedes reservar hasta ${MAX_HORAS_POR_CONFIRMACION} horas por confirmación.`,
        };
    }

    const guardadas = await AppDataSource.transaction(async (manager) => {
        await manager.query("SELECT pg_advisory_xact_lock($1)", [taller.id_taller]);

        const repo = manager.getRepository(ReservaEntity);
        const bloquesPorFecha = {};
        const reservasPorFecha = {};
        const ahora = ahoraEnChile();
        const resultado = [];

        for (const { fecha, hora_inicio, hora_fin } of items) {
            if (!bloquesPorFecha[fecha]) {
                bloquesPorFecha[fecha] = bloquesSimples(
                    await manager.getRepository(AgendaEntity).find({
                        where: { taller: { id_taller: taller.id_taller }, dia_semana: diaSemanaDe(fecha), activo: true },
                    })
                );
                reservasPorFecha[fecha] = simplificar(
                    await repo.find({
                        where: { taller: { id_taller: taller.id_taller }, fecha, estado: In(ESTADOS_QUE_OCUPAN) },
                    })
                );
            }

            const problema = validarRango({
                fecha,
                hora_inicio,
                hora_fin,
                bloques: bloquesPorFecha[fecha],
                reservas: reservasPorFecha[fecha],
                ahora,
            });
            if (problema) {
                throw { ...problema, message: `${detalleReserva({ fecha, hora_inicio, hora_fin })}: ${problema.message}` };
            }

            const guardada = await repo.save(
                repo.create({
                    fecha,
                    hora_inicio,
                    hora_fin,
                    estado: "pendiente_pago",
                    politicas_version: VERSION_POLITICAS,
                    politicas_aceptadas_en: new Date(),
                    taller: { id_taller: taller.id_taller },
                    usuario: { id_usuario: parseInt(id_usuario) },
                })
            );

            reservasPorFecha[fecha].push({ hora_inicio, hora_fin });

            const horas = (aMinutos(hora_fin) - aMinutos(hora_inicio)) / 60;
            const cobro = await crearPagosDeReservaService(manager, guardada, id_usuario, taller);
            resultado.push({
                ...guardada,
                horas,
                total: horas * taller.precio,
                pago: { id_pago: cobro.pago.id_pago, tipo: cobro.pago.tipo, monto: cobro.pago.monto, limite: cobro.pago.limite },
            });
        }
        return resultado;
    });

    await crearNotificacionService(id_usuario, {
        tipo: "pago_habilitado",
        titulo: "Paga para confirmar tu reserva",
        mensaje: `Apartamos tus horas por 1 hora: ${guardadas.map((r) => detalleReserva(r)).join("; ")}. Paga el total y sube el comprobante en Pagos para confirmarlas; si no, se liberan.`,
        enlace: "/pagos",
    });
    for (const r of guardadas) await notificarStaffReservaNueva(id_usuario, r);

    return guardadas;
};

export const crearReservaService = async (id_usuario, datos) => {
    const [reserva] = await crearReservasService(id_usuario, [datos]);
    return reserva;
};

export const cancelarReservaService = async (id_reserva, id_usuario, rolUsuario) => {
    const reserva = await reservaRepository.findOne({
        where: { id_reserva: parseInt(id_reserva) },
        relations: ["usuario"],
    });
    if (!reserva) throw { status: 404, message: "Reserva no encontrada" };

    const esDueño = String(reserva.usuario.id_usuario) === String(id_usuario);
    const esGestor = rolUsuario === "Admin" || rolUsuario === "Fundador/a";
    if (!esDueño && !esGestor) {
        throw { status: 403, message: "No puedes cancelar una reserva que no es tuya." };
    }

    if (!esGestor && reserva.estado === "confirmada") {
        const anticipacion = diasHabilesDeAnticipacion(ahoraEnChile().fecha, String(reserva.fecha).slice(0, 10));
        if (anticipacion < DIAS_HABILES_PARA_CANCELAR) {
            throw {
                status: 409,
                message: `Según las políticas, las cancelaciones se piden con al menos ${DIAS_HABILES_PARA_CANCELAR} días hábiles de anticipación. Escríbenos por Soporte.`,
            };
        }
    }

    const yaCancelada = reserva.estado === "cancelada";
    await reservaRepository.update(id_reserva, { estado: "cancelada" });
    await cancelarPagosDeReservaService(reserva.id_reserva);

    if (!yaCancelada) {
        const detalle = detalleReserva(reserva);
        await notificarReservaCancelada(reserva.usuario.id_usuario, detalle, !esDueño);
        await notificarStaffReservaCancelada(id_usuario, reserva.usuario.id_usuario, reserva);
    }
    return true;
};

export const getMisReservasService = async (id_usuario) => {
    return await reservaRepository.find({
        where: { usuario: { id_usuario: parseInt(id_usuario) } },
        relations: ["taller"],
        order: { fecha: "DESC", hora_inicio: "DESC" },
    });
};

export const PERIODOS_RESERVAS = ["proximas", "pasadas", "canceladas", "todas"];

const aplicarPeriodo = (qb, periodo, hoy, hora) => {
    const futura = "(r.fecha > :hoy OR (r.fecha = :hoy AND r.hora_fin > :hora))";
    switch (periodo) {
        case "proximas":
            return qb.andWhere("r.estado IN ('confirmada', 'pendiente_pago')").andWhere(futura, { hoy, hora });
        case "pasadas":
            return qb.andWhere("r.estado = 'confirmada'").andWhere("NOT " + futura, { hoy, hora });
        case "canceladas":
            return qb.andWhere("r.estado = 'cancelada'");
        default:
            return qb;
    }
};

export const getReservasService = async ({ periodo = "proximas", page = 1, limit = 10 }) => {
    const taller = await getTaller0Service();
    const ahora = ahoraEnChile();
    const hoy = ahora.fecha;
    const hora = aHora(ahora.minutos);

    const qb = reservaRepository
        .createQueryBuilder("r")
        .leftJoin("r.usuario", "u")
        .select([
            "r.id_reserva",
            "r.fecha",
            "r.hora_inicio",
            "r.hora_fin",
            "r.estado",
            "r.created_at",
            "u.id_usuario",
            "u.nombre",
            "u.apellido",
            "u.email",
            "u.telefono",
        ])
        .where("r.id_taller = :id", { id: taller.id_taller });

    aplicarPeriodo(qb, periodo, hoy, hora);

    const ascendente = periodo === "proximas";
    const orden = ascendente ? "ASC" : "DESC";
    const [filas, total] = await qb
        .orderBy("r.fecha", orden)
        .addOrderBy("r.hora_inicio", orden)
        .skip((page - 1) * limit)
        .take(limit)
        .getManyAndCount();

    const cuentas = {};
    for (const p of PERIODOS_RESERVAS) {
        const q = reservaRepository.createQueryBuilder("r").where("r.id_taller = :id", { id: taller.id_taller });
        cuentas[p] = await aplicarPeriodo(q, p, hoy, hora).getCount();
    }

    const reservas = filas.map((r) => {
        const horas = (aMinutos(r.hora_fin) - aMinutos(r.hora_inicio)) / 60;
        return {
            id_reserva: r.id_reserva,
            fecha: r.fecha,
            hora_inicio: normalizarHora(r.hora_inicio),
            hora_fin: normalizarHora(r.hora_fin),
            estado: r.estado,
            horas,
            total: horas * taller.precio,
            created_at: r.created_at,
            usuario: r.usuario
                ? {
                    id_usuario: r.usuario.id_usuario,
                    nombre: r.usuario.nombre,
                    apellido: r.usuario.apellido,
                    email: r.usuario.email,
                    telefono: r.usuario.telefono,
                }
                : null,
        };
    });

    return { reservas, total, page, limit, totalPages: Math.max(1, Math.ceil(total / limit)), cuentas };
};