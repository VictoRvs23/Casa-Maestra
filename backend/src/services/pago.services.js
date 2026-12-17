import { PassThrough } from "stream";
import { Between } from "typeorm";
import { AppDataSource } from "../config/configDb.js";
import PagoEntity from "../entities/pago.entity.js";
import AsignacionTallerEntity from "../entities/asignacionTaller.entity.js";
import ArriendoEntity from "../entities/arriendo.entity.js";
import TallerEntity from "../entities/taller.entity.js";
import UsuarioEntity from "../entities/usuario.entity.js";
import { ahoraEnChile, aHora, aMinutos, normalizarHora } from "../helpers/horarios.helper.js";
import ReservaEntity from "../entities/reserva.entity.js";
import { ascenderRolService } from "./usuario.services.js";
import { detalleReserva, notificarReservaConfirmada, notificarReservaCancelada } from "./notificacion.eventos.js";
import {
    DIAS_HABILITADO,
    DIAS_RECORDATORIO,
    diasEntre,
    fechaLarga,
    nombreDelPeriodo,
    numeroDeComprobante,
    periodoDe,
    primerVencimiento,
    limiteMasTardio,
    limiteMasTemprano,
    minutosEntreLocal,
    siguienteVencimiento,
    sumarDias,
    sumarMinutosLocal,
    textoDeLimite,
    venceEn,
} from "../helpers/pagos.helper.js";
import { borrarComprobante } from "../upload/comprobante.upload.js";
import { FRONTEND_URL, PORT } from "../config/configEnv.js";
import { enviarBoletaPdf } from "./comprobante.pdf.js";
import { correoActivo, enviarCorreo, plantillaComprobante } from "./correo.services.js";
import {
    anularTransaccionWebpay,
    confirmarTransaccionWebpay,
    crearTransaccionWebpay,
    webpayEnPruebas,
} from "./webpay.services.js";
import {
    ROLES_STAFF,
    crearNotificacionService,
    crearNotificacionParaVariosService,
    idsPorRol,
} from "./notificacion.services.js";

const pagoRepository = AppDataSource.getRepository(PagoEntity);
const asignacionRepository = AppDataSource.getRepository(AsignacionTallerEntity);
const tallerRepository = AppDataSource.getRepository(TallerEntity);
const usuarioRepository = AppDataSource.getRepository(UsuarioEntity);

const TIPO_MENSUAL = "taller_mensual";
const hoy = () => ahoraEnChile().fecha;
const ahoraLocal = () => {
    const a = ahoraEnChile();
    return `${a.fecha} ${aHora(a.minutos)}`;
};
const esTaller0 = (tipo) => String(tipo).startsWith("taller0");
const ETIQUETAS_TALLER0 = { taller0_abono: "Abono 50%", taller0_saldo: "Saldo 50%", taller0_total: "Pago total" };
const MINUTOS_RETENCION_TOTAL = 60;
const reservaRepository = AppDataSource.getRepository(ReservaEntity);
const plata = (n) => `$${Number(n).toLocaleString("es-CL")}`;
const esStaff = (rol) => ROLES_STAFF.includes(rol);

export const estadoVisible = (pago, fecha = hoy()) => {
    if (pago.estado !== "pendiente") return pago.estado;
    if (pago.limite) return String(pago.limite) < ahoraLocal() ? "vencido" : "pendiente";
    return String(pago.vence) < fecha ? "vencido" : "pendiente";
};

const presentar = (pago, fecha = hoy()) => {
    const { comprobante, reserva, webpay_token, webpay_orden, ...resto } = pago;
    const dias = diasEntre(fecha, pago.vence);
    const taller0 = esTaller0(pago.tipo);
    return {
        ...resto,
        numero: numeroDeComprobante(pago.id_pago),
        periodo_nombre: nombreDelPeriodo(pago.periodo),
        vence_texto: fechaLarga(pago.vence),
        limite_texto: pago.limite ? textoDeLimite(pago.limite) : null,
        etiqueta: ETIQUETAS_TALLER0[pago.tipo] || null,
        estado_visible: estadoVisible(pago, fecha),
        dias_para_vencer: dias,
        habilitado: pago.estado === "pendiente" && (taller0 || dias <= DIAS_HABILITADO),
        tiene_comprobante: Boolean(comprobante),
        reserva: reserva
            ? {
                  id_reserva: reserva.id_reserva,
                  fecha: reserva.fecha,
                  hora_inicio: normalizarHora(reserva.hora_inicio),
                  hora_fin: normalizarHora(reserva.hora_fin),
                  estado: reserva.estado,
                  fecha_texto: fechaLarga(reserva.fecha),
              }
            : null,
    };
};

const POR_CONFIGURAR = "[Por configurar]";
const datosTransferencia = () => ({
    banco: process.env.PAGOS_BANCO || POR_CONFIGURAR,
    tipo_cuenta: process.env.PAGOS_TIPO_CUENTA || POR_CONFIGURAR,
    numero_cuenta: process.env.PAGOS_NUMERO_CUENTA || POR_CONFIGURAR,
    titular: process.env.PAGOS_TITULAR || POR_CONFIGURAR,
    rut: process.env.PAGOS_RUT || POR_CONFIGURAR,
    correo: process.env.PAGOS_CORREO || POR_CONFIGURAR,
});

const rangoDelMes = (mes) => {
    const [anio, m] = mes.split("-").map(Number);
    return { desde: `${mes}-01`, hasta: sumarDias(venceEn(anio, m + 1, 1), -1) };
};

{/* cuotas */}

export const generarCuotasDeAsignacion = async (asignacion, fecha = hoy()) => {
    const horizonte = sumarDias(fecha, DIAS_HABILITADO + 31);

    const existentes = new Set(
        (
            await pagoRepository.find({
                where: { asignacion: { id_asignacion: asignacion.id_asignacion } },
                select: { id_pago: true, periodo: true },
            })
        ).map((p) => String(p.periodo))
    );

    let vence = primerVencimiento(asignacion.fecha_inicio, asignacion.dia_vencimiento);
    while (vence <= horizonte && (!asignacion.fecha_fin || vence <= asignacion.fecha_fin)) {
        const periodo = periodoDe(vence);
        if (!existentes.has(periodo)) {
            try {
                await pagoRepository.save(
                    pagoRepository.create({
                        tipo: TIPO_MENSUAL,
                        concepto: asignacion.taller.nombre,
                        periodo,
                        vence,
                        monto: asignacion.monto_mensual,
                        estado: "pendiente",
                        asignacion: { id_asignacion: asignacion.id_asignacion },
                        taller: { id_taller: asignacion.taller.id_taller },
                        usuario: { id_usuario: asignacion.usuario.id_usuario },
                    })
                );
            } catch (error) {
                if (error.code !== "23505") throw error;
            }
        }
        vence = siguienteVencimiento(vence, asignacion.dia_vencimiento);
    }
};

export const generarCuotasService = async () => {
    const asignaciones = await asignacionRepository.find({
        where: { activa: true },
        relations: { taller: true, usuario: true },
    });
    for (const a of asignaciones) await generarCuotasDeAsignacion(a);
};

{/* asignaciones */}

export const getOpcionesAsignacionService = async () => {
    const activas = await asignacionRepository.find({
        where: { activa: true },
        relations: { taller: true, usuario: true },
        select: {
            id_asignacion: true,
            taller: { id_taller: true },
            usuario: { id_usuario: true, nombre: true, apellido: true },
        },
    });
    const ocupantes = {};
    for (const a of activas) {
        (ocupantes[a.taller.id_taller] = ocupantes[a.taller.id_taller] || []).push(`${a.usuario.nombre} ${a.usuario.apellido}`.trim());
    }
    const usuarioOcupado = new Set(activas.map((a) => a.usuario.id_usuario));

    const residentes = await usuarioRepository.find({
        where: { rol: "Residente" },
        select: { id_usuario: true, nombre: true, apellido: true, email: true },
        order: { nombre: "ASC", apellido: "ASC" },
    });
    const talleres = await tallerRepository.find({
        where: { tipo_arriendo: "mensual" },
        select: { id_taller: true, nombre: true, precio: true, capacidad: true, ancho_metros: true, largo_metros: true },
        order: { nombre: "ASC" },
    });

    return {
        residentes: residentes.filter((r) => !usuarioOcupado.has(r.id_usuario)),
        talleres: talleres.map((t) => ({ ...t, ocupantes: ocupantes[t.id_taller] || [] })),
    };
};

export const getAsignacionesService = async () =>
    await asignacionRepository
        .createQueryBuilder("s")
        .innerJoin("s.usuario", "u")
        .innerJoin("s.taller", "t")
        .select([
            "s.id_asignacion",
            "s.monto_mensual",
            "s.dia_vencimiento",
            "s.fecha_inicio",
            "s.fecha_fin",
            "u.id_usuario",
            "u.nombre",
            "u.apellido",
            "u.email",
            "t.id_taller",
            "t.nombre",
        ])
        .where("s.activa = true")
        .orderBy("t.nombre", "ASC")
        .getMany();

export const asignarTallerService = async ({ id_usuario, id_taller, monto_mensual, dia_vencimiento, fecha_inicio, repartir = false }) => {
    const fecha = hoy();
    if (diasEntre(fecha_inicio, fecha) > 31) {
        throw { status: 400, message: "La fecha de inicio no puede ser de hace más de un mes." };
    }

    const usuario = await usuarioRepository.findOneBy({ id_usuario: parseInt(id_usuario) });
    if (!usuario) throw { status: 404, message: "No encontramos a esa persona." };
    if (usuario.rol !== "Residente") {
        throw { status: 400, message: "Solo se puede asignar un taller a una persona con rol Residente." };
    }

    const taller = await tallerRepository.findOneBy({ id_taller: parseInt(id_taller) });
    if (!taller) throw { status: 404, message: "Taller no encontrado." };
    if (taller.tipo_arriendo !== "mensual") {
        throw { status: 400, message: "Este taller no se arrienda por mes." };
    }

    const guardada = await AppDataSource.transaction(async (manager) => {
        await manager.query("SELECT pg_advisory_xact_lock($1, $2)", [2, taller.id_taller]);

        const repo = manager.getRepository(AsignacionTallerEntity);

        const delResidente = await repo.count({ where: { activa: true, usuario: { id_usuario: usuario.id_usuario } } });
        if (delResidente > 0) {
            throw { status: 409, message: "Esta persona ya tiene un taller asignado. Cada residente puede tener solo uno." };
        }

        const otros = await repo.find({ where: { activa: true, taller: { id_taller: taller.id_taller } } });

        const arriendos = await manager
            .getRepository(ArriendoEntity)
            .createQueryBuilder("a")
            .where("a.id_taller = :id", { id: taller.id_taller })
            .andWhere("a.estado = 'confirmada'")
            .andWhere("a.fecha_fin >= :inicio", { inicio: fecha_inicio })
            .getCount();
        if (arriendos > 0) {
            throw { status: 409, message: "Este taller tiene un arriendo vigente que se cruza con esa fecha de inicio." };
        }

        const parte = Math.round(taller.precio / (otros.length + 1));
        const nueva = await repo.save(
            repo.create({
                monto_mensual: repartir ? parte : (monto_mensual ?? (otros.length > 0 ? parte : taller.precio)),
                dia_vencimiento,
                fecha_inicio,
                activa: true,
                taller: { id_taller: taller.id_taller },
                usuario: { id_usuario: usuario.id_usuario },
            })
        );
        return { nueva, otros, parte };
    });
    const { nueva: guardadaNueva, otros, parte } = guardada;

    await generarCuotasDeAsignacion({
        ...guardadaNueva,
        taller: { id_taller: taller.id_taller, nombre: taller.nombre },
        usuario: { id_usuario: usuario.id_usuario },
    });

    if (repartir) {
        for (const otra of otros) await modificarAsignacionService(otra.id_asignacion, { monto_mensual: parte });
    }

    await crearNotificacionService(usuario.id_usuario, {
        tipo: "taller_asignado",
        titulo: "Te asignaron un taller",
        mensaje: `Ahora tienes el ${taller.nombre}${otros.length > 0 ? ", que compartes con otros residentes" : ""}. Revisa los pagos mensuales en la sección Pagos.`,
        enlace: "/pagos",
    });

    return guardadaNueva;
};

export const modificarAsignacionService = async (id_asignacion, { monto_mensual, dia_vencimiento }) => {
    const asignacion = await asignacionRepository.findOne({
        where: { id_asignacion: parseInt(id_asignacion), activa: true },
        relations: { usuario: true, taller: true },
    });
    if (!asignacion) throw { status: 404, message: "No encontramos esa asignación." };

    const cambios = {};
    if (monto_mensual !== undefined && monto_mensual !== asignacion.monto_mensual) cambios.monto_mensual = monto_mensual;
    if (dia_vencimiento !== undefined && dia_vencimiento !== asignacion.dia_vencimiento) cambios.dia_vencimiento = dia_vencimiento;
    if (Object.keys(cambios).length === 0) return asignacion;

    await asignacionRepository.update(asignacion.id_asignacion, cambios);

    const fecha = hoy();
    const pendientes = await pagoRepository.find({
        where: { asignacion: { id_asignacion: asignacion.id_asignacion }, estado: "pendiente" },
        select: { id_pago: true, periodo: true, vence: true },
    });
    for (const p of pendientes) {
        const datos = {};
        if (cambios.monto_mensual !== undefined) datos.monto = cambios.monto_mensual;
        if (cambios.dia_vencimiento !== undefined && String(p.vence) >= fecha) {
            const [anio, mes] = String(p.periodo).split("-").map(Number);
            const nueva = venceEn(anio, mes, cambios.dia_vencimiento);
            if (nueva >= fecha) datos.vence = nueva;
        }
        if (Object.keys(datos).length > 0) await pagoRepository.update(p.id_pago, datos);
    }

    if (cambios.monto_mensual !== undefined) {
        await crearNotificacionService(asignacion.usuario.id_usuario, {
            tipo: "taller_asignado",
            titulo: "Cambió el valor de tu taller",
            mensaje: `El arriendo mensual del ${asignacion.taller.nombre} ahora es de ${plata(cambios.monto_mensual)}.`,
            enlace: "/pagos",
        });
    }

    return { ...asignacion, ...cambios };
};

export const terminarAsignacionService = async (id_asignacion) => {
    const asignacion = await asignacionRepository.findOne({
        where: { id_asignacion: parseInt(id_asignacion) },
        relations: { usuario: true, taller: true },
    });
    if (!asignacion || !asignacion.activa) throw { status: 404, message: "No encontramos esa asignación." };

    const fecha = hoy();
    await asignacionRepository.update(asignacion.id_asignacion, { activa: false, fecha_fin: fecha });

    const futuras = await pagoRepository.find({
        where: { asignacion: { id_asignacion: asignacion.id_asignacion }, estado: "pendiente" },
        select: { id_pago: true, vence: true },
    });
    const sinCobrar = futuras.filter((p) => String(p.vence) > fecha).map((p) => p.id_pago);
    if (sinCobrar.length > 0) await pagoRepository.delete(sinCobrar);

    await crearNotificacionService(asignacion.usuario.id_usuario, {
        tipo: "taller_asignado",
        titulo: "Terminó tu asignación de taller",
        mensaje: `Ya no tienes asignado el ${asignacion.taller.nombre}.`,
        enlace: "/pagos",
    });
    return true;
};

{/* residente */}

export const getMisPagosService = async (id_usuario) => {
    const fecha = hoy();
    const asignacion = await asignacionRepository.findOne({
        where: { usuario: { id_usuario: parseInt(id_usuario) }, activa: true },
        relations: { taller: true },
    });

    const pagos = await pagoRepository.find({
        where: { usuario: { id_usuario: parseInt(id_usuario) } },
        relations: { reserva: true },
        order: { vence: "DESC", id_pago: "DESC" },
    });

    const mensuales = pagos.filter((p) => p.tipo === TIPO_MENSUAL);
    const abiertos = mensuales
        .filter((p) => p.estado === "pendiente" || p.estado === "por_revisar")
        .sort((a, b) => String(a.vence).localeCompare(String(b.vence)));
    const cuotaActual = abiertos[0] || null;

    const ahora = ahoraLocal();
    const hace24h = sumarMinutosLocal(ahora, -24 * 60);
    const reservasTaller0 = pagos
        .filter(
            (p) =>
                esTaller0(p.tipo) &&
                p.reserva &&
                (((p.estado === "pendiente" || p.estado === "por_revisar") && p.reserva.estado !== "cancelada") ||
                    (p.estado === "cancelado" &&
                        p.reserva.estado === "cancelada" &&
                        p.limite &&
                        String(p.limite) < ahora &&
                        String(p.limite) >= hace24h))
        )
        .sort((a, b) =>
            `${a.reserva.fecha} ${a.reserva.hora_inicio}`.localeCompare(`${b.reserva.fecha} ${b.reserva.hora_inicio}`)
        );

    const historial = pagos.filter(
        (p) => p.estado === "pagado" || (p.tipo === TIPO_MENSUAL && p.estado === "por_revisar" && p.id_pago !== cuotaActual?.id_pago)
    );

    return {
        asignacion: asignacion
            ? {
                  id_asignacion: asignacion.id_asignacion,
                  monto_mensual: asignacion.monto_mensual,
                  dia_vencimiento: asignacion.dia_vencimiento,
                  fecha_inicio: asignacion.fecha_inicio,
                  taller: {
                      id_taller: asignacion.taller.id_taller,
                      nombre: asignacion.taller.nombre,
                      capacidad: asignacion.taller.capacidad,
                      ancho_metros: asignacion.taller.ancho_metros,
                      largo_metros: asignacion.taller.largo_metros,
                      imagen: asignacion.taller.imagen,
                  },
              }
            : null,
        comparte_con: asignacion
            ? (await asignacionRepository.count({ where: { activa: true, taller: { id_taller: asignacion.taller.id_taller } } })) - 1
            : 0,
        cuota_actual: cuotaActual ? presentar(cuotaActual, fecha) : null,
        reservas_taller0: reservasTaller0.map((p) => presentar(p, fecha)),
        historial: historial.map((p) => presentar(p, fecha)),
        datos_transferencia: datosTransferencia(),
        webpay: { pruebas: webpayEnPruebas() },
        dias_habilitado: DIAS_HABILITADO,
    };
};

const verificarQueSePuedePagar = (pago) => {
    if (pago.estado !== "pendiente") {
        throw { status: 409, message: "Este pago ya fue enviado o confirmado." };
    }
    if (esTaller0(pago.tipo)) {
        if (pago.limite && String(pago.limite) < ahoraLocal()) {
            throw { status: 409, message: "El plazo para pagar venció." };
        }
    } else if (diasEntre(hoy(), pago.vence) > DIAS_HABILITADO) {
        throw { status: 409, message: `El pago se habilita ${DIAS_HABILITADO} días antes del vencimiento.` };
    }
};

export const subirComprobanteService = async (id_usuario, id_pago, archivo) => {
    if (!archivo) throw { status: 400, message: "Adjunta el comprobante de la transferencia." };

    const pago = await pagoRepository.findOne({
        where: { id_pago: parseInt(id_pago) },
        relations: { usuario: true },
    });
    if (!pago || String(pago.usuario.id_usuario) !== String(id_usuario)) {
        throw { status: 404, message: "No encontramos ese pago." };
    }
    verificarQueSePuedePagar(pago);

    const anterior = pago.comprobante;
    await pagoRepository.update(pago.id_pago, {
        estado: "por_revisar",
        metodo: "transferencia",
        comprobante: archivo.path,
        motivo_rechazo: null,
    });
    borrarComprobante(anterior);

    const persona = await usuarioRepository.findOneBy({ id_usuario: pago.usuario.id_usuario });
    const nombre = persona ? `${persona.nombre} ${persona.apellido}`.trim() : "Un residente";
    await crearNotificacionParaVariosService(await idsPorRol(ROLES_STAFF), {
        tipo: "pago_por_revisar",
        titulo: "Comprobante por revisar",
        mensaje: `${nombre} envió el comprobante de ${pago.concepto} (${nombreDelPeriodo(pago.periodo)}, ${plata(pago.monto)}).`,
        enlace: "/pagos",
    });

    return presentar(await pagoRepository.findOneBy({ id_pago: pago.id_pago }));
};

{/* archivos */}

const pagoConPermiso = async (id_pago, usuario) => {
    const pago = await pagoRepository.findOne({
        where: { id_pago: parseInt(id_pago) },
        relations: { usuario: true, reserva: true },
    });
    if (!pago) throw { status: 404, message: "No encontramos ese pago." };
    const esDueño = String(pago.usuario.id_usuario) === String(usuario.id_usuario);
    if (!esDueño && !esStaff(usuario.rol)) throw { status: 403, message: "No tienes permiso para ver este pago." };
    return pago;
};

export const getComprobanteArchivoService = async (id_pago, usuario) => {
    const pago = await pagoConPermiso(id_pago, usuario);
    if (!pago.comprobante) throw { status: 404, message: "Este pago no tiene un comprobante adjunto." };
    return pago.comprobante;
};

const datosDeBoleta = (pago, persona) => {
    const r = pago.reserva;
    return {
        numero: numeroDeComprobante(pago.id_pago),
        residente: persona ? `${persona.nombre} ${persona.apellido}`.trim() : "",
        email: persona?.email || "",
        concepto: pago.concepto,
        etiqueta_periodo: r ? "Reserva" : "Periodo",
        periodo: r
            ? `${fechaLarga(r.fecha)}, ${normalizarHora(r.hora_inicio)} a ${normalizarHora(r.hora_fin)}`
            : nombreDelPeriodo(pago.periodo),
        vence: r ? null : fechaLarga(pago.vence),
        metodo: pago.metodo,
        fecha_pago: pago.fecha_pago,
        monto: pago.monto,
    };
};

export const getDatosBoletaService = async (id_pago, usuario) => {
    const pago = await pagoConPermiso(id_pago, usuario);
    if (pago.estado !== "pagado") throw { status: 409, message: "La boleta estará disponible cuando se confirme el pago." };

    const persona = await usuarioRepository.findOneBy({ id_usuario: pago.usuario.id_usuario });
    return datosDeBoleta(pago, persona);
};

{/* administración */}

export const revisarPagoService = async (id_pago, { accion, motivo }, id_revisor) => {
    const pago = await pagoRepository.findOne({
        where: { id_pago: parseInt(id_pago) },
        relations: { usuario: true, reserva: true, taller: true },
    });
    if (!pago) throw { status: 404, message: "No encontramos ese pago." };
    if (pago.estado !== "por_revisar") {
        throw { status: 409, message: "Este pago no está esperando revisión." };
    }

    const id_destino = pago.usuario.id_usuario;
    const detalle = pago.reserva
        ? `${pago.concepto}, ${detalleReserva(pago.reserva)}`
        : `${pago.concepto}, ${nombreDelPeriodo(pago.periodo)}`;

    if (accion === "aprobar") {
        await pagoRepository.update(pago.id_pago, {
            estado: "pagado",
            fecha_pago: new Date(),
            id_revisor: parseInt(id_revisor),
            motivo_rechazo: null,
        });
        await alAprobarse(pago, detalle);
    } else {
        const archivo = pago.comprobante;
        await pagoRepository.update(pago.id_pago, {
            estado: "pendiente",
            metodo: null,
            comprobante: null,
            motivo_rechazo: motivo,
            id_revisor: parseInt(id_revisor),
        });
        borrarComprobante(archivo);
        await crearNotificacionService(id_destino, {
            tipo: "pago_rechazado",
            titulo: "Tu comprobante fue rechazado",
            mensaje: `No pudimos confirmar el pago de ${detalle}. Motivo: ${motivo}`,
            enlace: "/pagos",
        });
    }

    return presentar(await pagoRepository.findOne({ where: { id_pago: pago.id_pago }, relations: { reserva: true } }));
};

export const getPagosAdminService = async ({ tipo = TIPO_MENSUAL, mes, estado = "", q = "", page = 1, limit = 10 }) => {
    const fecha = hoy();
    const ahora = ahoraLocal();
    const mesFiltro = mes === undefined ? fecha.slice(0, 7) : mes;
    const rango = mesFiltro ? rangoDelMes(mesFiltro) : null;
    const delTaller0 = tipo === "taller0";

    const base = (qb) => {
        if (delTaller0) qb.andWhere("p.tipo LIKE 'taller0%'");
        else qb.andWhere("p.tipo = :mensual", { mensual: TIPO_MENSUAL });
        if (rango) {
            qb.andWhere("COALESCE(rv.fecha, p.vence) >= :desde AND COALESCE(rv.fecha, p.vence) <= :hasta", rango);
        }
        return qb;
    };
    const vencido = "(p.estado = 'pendiente' AND ((p.limite IS NULL AND p.vence < :hoy) OR (p.limite IS NOT NULL AND p.limite < :ahora)))";

    const qb = base(
        pagoRepository
            .createQueryBuilder("p")
            .innerJoin("p.usuario", "u")
            .leftJoin("p.taller", "t")
            .leftJoin("p.reserva", "rv")
            .select([
                "p.id_pago",
                "p.tipo",
                "p.concepto",
                "p.periodo",
                "p.vence",
                "p.limite",
                "p.monto",
                "p.estado",
                "p.metodo",
                "p.comprobante",
                "p.fecha_pago",
                "p.motivo_rechazo",
                "u.id_usuario",
                "u.nombre",
                "u.apellido",
                "u.email",
                "t.id_taller",
                "t.nombre",
                "rv.id_reserva",
                "rv.fecha",
                "rv.hora_inicio",
                "rv.hora_fin",
                "rv.estado",
            ])
    );

    if (estado === "vencido") qb.andWhere(vencido, { hoy: fecha, ahora });
    else if (estado === "pendiente") qb.andWhere(`p.estado = 'pendiente' AND NOT ${vencido}`, { hoy: fecha, ahora });
    else if (estado) qb.andWhere("p.estado = :estado", { estado });
    else qb.andWhere("p.estado <> 'cancelado'");
    if (q) {
        qb.andWhere(
            "(u.nombre ILIKE :q OR u.apellido ILIKE :q OR CONCAT(u.nombre, ' ', u.apellido) ILIKE :q OR p.concepto ILIKE :q)",
            { q: `%${q}%` }
        );
    }

    const total = await qb.getCount();
    const pagos = await qb
        .orderBy("COALESCE(rv.fecha, p.vence)", "DESC")
        .addOrderBy("p.id_pago", "DESC")
        .offset((page - 1) * limit)
        .limit(limit)
        .getMany();

    const delMes = await base(
        pagoRepository
            .createQueryBuilder("p")
            .leftJoin("p.reserva", "rv")
            .select(["p.id_pago", "p.monto", "p.estado", "p.vence", "p.limite"])
    ).getMany();

    const kpis = { recaudado: 0, pendiente: 0, vencido: 0, por_revisar: 0, pagados: 0, total: 0 };
    for (const p of delMes) {
        const visible = estadoVisible(p, fecha);
        if (visible === "cancelado") continue;
        kpis.total += 1;
        if (visible === "pagado") {
            kpis.recaudado += p.monto;
            kpis.pagados += 1;
        } else if (visible === "vencido") kpis.vencido += p.monto;
        else if (visible === "por_revisar") kpis.por_revisar += 1;
        else kpis.pendiente += p.monto;
    }

    return {
        pagos: pagos.map((p) => presentar(p, fecha)),
        total,
        page,
        limit,
        totalPages: Math.max(1, Math.ceil(total / limit)),
        mes: mesFiltro,
        kpis,
    };
};

{/* taller 0 */}

export const crearPagosDeReservaService = async (manager, reserva, id_usuario, taller) => {
    const repo = manager.getRepository(PagoEntity);
    const horas = (aMinutos(reserva.hora_fin) - aMinutos(reserva.hora_inicio)) / 60;
    const total = Math.round(horas * taller.precio);
    const ahora = ahoraLocal();
    const inicio = `${reserva.fecha} ${normalizarHora(reserva.hora_inicio)}`;
    const detalle = detalleReserva(reserva);
    const periodo = `${String(reserva.fecha).slice(0, 7)}-01`;

    const nuevo = (tipo, monto, limite) =>
        repo.save(
            repo.create({
                tipo,
                concepto: `Taller 0 · ${ETIQUETAS_TALLER0[tipo]} · ${detalle}`.slice(0, 120),
                periodo,
                vence: limite.slice(0, 10),
                limite,
                monto,
                estado: "pendiente",
                reserva: { id_reserva: reserva.id_reserva },
                taller: { id_taller: taller.id_taller },
                usuario: { id_usuario: parseInt(id_usuario) },
            })
        );

    /* según las políticas, la reserva se confirma solo con el pago del 100% y se mantiene 1 hora */
    const limite = limiteMasTemprano(sumarMinutosLocal(ahora, MINUTOS_RETENCION_TOTAL), inicio);
    return { tipo: "total", pago: await nuevo("taller0_total", total, limite), total };
};

const alAprobarse = async (pago, detalle) => {
    await crearNotificacionService(pago.usuario.id_usuario, {
        tipo: "pago_confirmado",
        titulo: "Pago confirmado",
        mensaje: `Confirmamos tu pago de ${detalle}. Tu comprobante ya está en el historial.`,
        enlace: "/pagos",
    });
    if (pago.reserva) await alConfirmarPagoDeReserva(pago);
    enviarComprobanteDePagoService(pago.id_pago);
};

const alConfirmarPagoDeReserva = async (pago) => {
    const reserva = pago.reserva;
    if (reserva.estado === "cancelada") return;

    if (reserva.estado === "pendiente_pago") {
        await reservaRepository.update(reserva.id_reserva, { estado: "confirmada" });
        await notificarReservaConfirmada(pago.usuario.id_usuario, detalleReserva(reserva));

        try {
            await ascenderRolService(pago.usuario.id_usuario, "Tallerista");
        } catch (error) {
            console.error("No se pudo asignar el rol Tallerista:", error.message);
        }
    }

    if (pago.tipo === "taller0_abono") {
        const horas = (aMinutos(reserva.hora_fin) - aMinutos(reserva.hora_inicio)) / 60;
        const total = Math.round(horas * (pago.taller?.precio ?? 0));
        const saldo = total > 0 ? total - pago.monto : 0;
        if (saldo <= 0) return;

        const ahora = ahoraLocal();
        const inicio = `${reserva.fecha} ${normalizarHora(reserva.hora_inicio)}`;
        const limite = limiteMasTemprano(
            limiteMasTardio(sumarMinutosLocal(inicio, -24 * 60), sumarMinutosLocal(ahora, 6 * 60)),
            inicio
        );
        try {
            const creado = await pagoRepository.save(
                pagoRepository.create({
                    tipo: "taller0_saldo",
                    concepto: `Taller 0 · ${ETIQUETAS_TALLER0.taller0_saldo} · ${detalleReserva(reserva)}`.slice(0, 120),
                    periodo: pago.periodo,
                    vence: limite.slice(0, 10),
                    limite,
                    monto: saldo,
                    estado: "pendiente",
                    reserva: { id_reserva: reserva.id_reserva },
                    taller: pago.taller ? { id_taller: pago.taller.id_taller } : null,
                    usuario: { id_usuario: pago.usuario.id_usuario },
                })
            );
            await crearNotificacionService(pago.usuario.id_usuario, {
                tipo: "pago_habilitado",
                titulo: "Falta el saldo de tu reserva",
                mensaje: `Paga el saldo de ${plata(saldo)} antes del ${textoDeLimite(limite)}. Si no, la reserva se cancela.`,
                enlace: "/pagos",
                clave: `pago-${creado.id_pago}-habilitado`,
            });
        } catch (error) {
            console.error("No se pudo crear el saldo de la reserva:", error.message);
        }
    }
};

export const cancelarPagosDeReservaService = async (id_reserva) => {
    const pendientes = await pagoRepository.find({
        where: { reserva: { id_reserva: parseInt(id_reserva) }, estado: "pendiente" },
        select: { id_pago: true },
    });
    for (const p of pendientes) await pagoRepository.update(p.id_pago, { estado: "cancelado" });
};

export const vencerReservasTaller0Service = async () => {
    const ahora = ahoraLocal();
    const vencidos = await pagoRepository.find({
        where: { estado: "pendiente" },
        relations: { reserva: true, usuario: true },
    });

    for (const p of vencidos) {
        if (!esTaller0(p.tipo) || !p.limite || String(p.limite) >= ahora) continue;
        if (!p.reserva || p.reserva.estado === "cancelada") {
            await pagoRepository.update(p.id_pago, { estado: "cancelado" });
            continue;
        }

        await reservaRepository.update(p.reserva.id_reserva, { estado: "cancelada" });
        await cancelarPagosDeReservaService(p.reserva.id_reserva);
        await notificarReservaCancelada(p.usuario.id_usuario, `${detalleReserva(p.reserva)} (no se pagó a tiempo)`, true);
    }

    const limiteAviso = sumarMinutosLocal(ahora, 24 * 60);
    const porVencer = await pagoRepository.find({
        where: { estado: "pendiente" },
        relations: { reserva: true },
    });
    for (const p of porVencer) {
        if (!esTaller0(p.tipo) || !p.limite || !p.reserva || p.reserva.estado === "cancelada") continue;
        if (String(p.limite) < ahora || String(p.limite) > limiteAviso) continue;
        const usuario = await pagoRepository.findOne({ where: { id_pago: p.id_pago }, relations: { usuario: true } });
        await crearNotificacionService(usuario.usuario.id_usuario, {
            tipo: "pago_recordatorio",
            titulo: "Tu reserva está por cancelarse",
            mensaje: `Paga ${plata(p.monto)} antes del ${textoDeLimite(p.limite)} para mantener tu reserva.`,
            enlace: "/pagos",
            clave: `pago-${p.id_pago}-aviso`,
        });
    }
};

export const getResumenPagosService = async (cantidad = 6) => {
    const fecha = hoy();
    const mesActual = fecha.slice(0, 7);
    const [anioActual, mesNum] = mesActual.split("-").map(Number);

    const meses = [];
    for (let i = cantidad - 1; i >= 0; i--) {
        let mes = mesNum - i;
        let anio = anioActual;
        while (mes <= 0) {
            mes += 12;
            anio -= 1;
        }
        meses.push(`${anio}-${String(mes).padStart(2, "0")}`);
    }

    const pagos = await pagoRepository
        .createQueryBuilder("p")
        .innerJoin("p.usuario", "u")
        .leftJoin("p.reserva", "rv")
        .select(["p.id_pago", "p.tipo", "p.concepto", "p.vence", "p.limite", "p.monto", "p.estado", "p.fecha_pago", "u.nombre", "u.apellido", "rv.fecha"])
        .where("p.estado <> 'cancelado'")
        .andWhere("(p.vence >= :desde OR p.fecha_pago >= :desde OR p.estado IN ('pendiente', 'por_revisar'))", { desde: `${meses[0]}-01` })
        .getMany();

    const porMes = Object.fromEntries(meses.map((m) => [m, { mes: m, talleres: 0, taller0: 0 }]));
    for (const p of pagos) {
        if (p.estado !== "pagado" || !p.fecha_pago) continue;
        const fila = porMes[ahoraEnChile(new Date(p.fecha_pago)).fecha.slice(0, 7)];
        if (!fila) continue;
        if (esTaller0(p.tipo)) fila.taller0 += p.monto;
        else fila.talleres += p.monto;
    }
    const serie = meses.map((m) => ({ ...porMes[m], total: porMes[m].talleres + porMes[m].taller0 }));

    const recaudadoMes = serie[serie.length - 1].total;
    const recaudadoAnterior = serie.length > 1 ? serie[serie.length - 2].total : 0;

    const kpis = { por_cobrar: 0, vencido: 0, por_revisar: 0 };
    const cuotasDelMes = pagos.filter((p) => p.tipo === TIPO_MENSUAL && String(p.vence).slice(0, 7) === mesActual);
    for (const p of pagos) {
        const visible = estadoVisible(p, fecha);
        if (visible === "vencido") kpis.vencido += p.monto;
        else if (visible === "por_revisar") kpis.por_revisar += 1;
        else if (visible === "pendiente" && String(p.vence).slice(0, 7) <= mesActual) kpis.por_cobrar += p.monto;
    }

    const vencidos = pagos
        .filter((p) => p.tipo === TIPO_MENSUAL && estadoVisible(p, fecha) === "vencido")
        .sort((a, b) => String(a.vence).localeCompare(String(b.vence)))
        .slice(0, 5)
        .map((p) => ({
            id_pago: p.id_pago,
            nombre: `${p.usuario.nombre} ${p.usuario.apellido}`.trim(),
            concepto: p.concepto,
            monto: p.monto,
            vence_texto: fechaLarga(p.vence),
            dias_atraso: diasEntre(p.vence, fecha),
        }));

    const talleresMensuales = await tallerRepository.count({ where: { tipo_arriendo: "mensual" } });
    const activas = await asignacionRepository.find({ where: { activa: true }, relations: { taller: true }, select: { id_asignacion: true, taller: { id_taller: true } } });
    const asignados = new Set(activas.map((a) => a.taller.id_taller)).size;

    return {
        mes_actual: mesActual,
        serie,
        kpis: {
            recaudado_mes: recaudadoMes,
            recaudado_anterior: recaudadoAnterior,
            variacion: recaudadoAnterior > 0 ? Math.round(((recaudadoMes - recaudadoAnterior) / recaudadoAnterior) * 100) : null,
            por_cobrar: kpis.por_cobrar,
            vencido: kpis.vencido,
            por_revisar: kpis.por_revisar,
            cuotas_mes: cuotasDelMes.length,
            cuotas_pagadas: cuotasDelMes.filter((p) => p.estado === "pagado").length,
            talleres_ocupados: asignados,
            talleres_total: talleresMensuales,
        },
        vencidos,
    };
};

export const getDatosInformeService = async (mes) => {
    const fecha = hoy();
    const rango = rangoDelMes(mes);

    const pagos = await pagoRepository
        .createQueryBuilder("p")
        .innerJoin("p.usuario", "u")
        .leftJoin("p.reserva", "rv")
        .select([
            "p.id_pago",
            "p.tipo",
            "p.concepto",
            "p.periodo",
            "p.vence",
            "p.limite",
            "p.monto",
            "p.estado",
            "p.metodo",
            "p.fecha_pago",
            "u.nombre",
            "u.apellido",
            "rv.fecha",
            "rv.hora_inicio",
            "rv.hora_fin",
        ])
        .where("COALESCE(rv.fecha, p.vence) >= :desde AND COALESCE(rv.fecha, p.vence) <= :hasta", rango)
        .orderBy("COALESCE(rv.fecha, p.vence)", "ASC")
        .addOrderBy("p.id_pago", "ASC")
        .getMany();

    const filas = pagos.map((p) => ({
        tipo: p.tipo,
        persona: `${p.usuario.nombre} ${p.usuario.apellido}`.trim(),
        concepto: p.concepto,
        periodo: nombreDelPeriodo(p.periodo),
        vence: fechaLarga(p.vence),
        reserva: p.reserva
            ? `${fechaLarga(p.reserva.fecha)}, ${normalizarHora(p.reserva.hora_inicio)} a ${normalizarHora(p.reserva.hora_fin)}`
            : "—",
        etiqueta: ETIQUETAS_TALLER0[p.tipo] || "—",
        monto: p.monto,
        estado_clave: estadoVisible(p, fecha),
        metodo: p.metodo,
        fecha_pago: p.fecha_pago,
    }));

    const resumen = {
        total: 0,
        cantidad: 0,
        pagado: 0,
        pendiente: 0,
        vencido: 0,
        por_revisar: 0,
        pagado_talleres: 0,
        pagado_taller0: 0,
        total_talleres: 0,
        total_taller0: 0,
    };
    for (const f of filas) {
        if (f.estado_clave === "cancelado") continue;
        const delTaller0 = esTaller0(f.tipo);
        resumen.cantidad += 1;
        resumen.total += f.monto;
        if (delTaller0) resumen.total_taller0 += f.monto;
        else resumen.total_talleres += f.monto;
        if (f.estado_clave === "pagado") {
            resumen.pagado += f.monto;
            if (delTaller0) resumen.pagado_taller0 += f.monto;
            else resumen.pagado_talleres += f.monto;
        } else if (f.estado_clave === "vencido") resumen.vencido += f.monto;
        else if (f.estado_clave === "por_revisar") resumen.por_revisar += 1;
        else resumen.pendiente += f.monto;
    }

    return {
        mes,
        mes_nombre: nombreDelPeriodo(`${mes}-01`),
        talleres: filas.filter((f) => !esTaller0(f.tipo)),
        taller0: filas.filter((f) => esTaller0(f.tipo)),
        resumen,
    };
};

{/* comprobante por correo */}

const boletaEnBuffer = (datos) =>
    new Promise((resolver, rechazar) => {
        const salida = new PassThrough();
        salida.setHeader = () => {};
        const partes = [];
        salida.on("data", (parte) => partes.push(parte));
        salida.on("end", () => resolver(Buffer.concat(partes)));
        salida.on("error", rechazar);
        enviarBoletaPdf(salida, datos);
    });

export const enviarComprobanteDePagoService = async (id_pago) => {
    if (!correoActivo()) return false;
    try {
        const pago = await pagoRepository.findOne({
            where: { id_pago: parseInt(id_pago) },
            relations: { usuario: true, reserva: true },
        });
        if (!pago || pago.estado !== "pagado") return false;

        const persona = await usuarioRepository.findOneBy({ id_usuario: pago.usuario.id_usuario });
        if (!persona?.email) return false;

        const datos = datosDeBoleta(pago, persona);
        const pdf = await boletaEnBuffer(datos);
        const correo = plantillaComprobante({
            nombre: persona.nombre,
            numero: datos.numero,
            concepto: pago.reserva ? `${pago.concepto}` : `${pago.concepto} · ${datos.periodo}`,
            monto: plata(pago.monto),
            url: `${FRONTEND_URL}/pagos`,
        });
        return await enviarCorreo({
            para: persona.email,
            asunto: `Comprobante de pago ${datos.numero}`,
            ...correo,
            adjuntos: [{ filename: `comprobante-${datos.numero}.pdf`, content: pdf, contentType: "application/pdf" }],
        });
    } catch (error) {
        console.error("No se pudo enviar el comprobante por correo:", error.message);
        return false;
    }
};

{/* webpay */}

const detalleDelPago = (pago) =>
    pago.reserva
        ? `${pago.concepto}, ${detalleReserva(pago.reserva)}`
        : `${pago.concepto}, ${nombreDelPeriodo(pago.periodo)}`;

const urlDeRetornoWebpay = () => `${process.env.BACKEND_URL || `http://localhost:${PORT}`}/api/pagos/webpay/retorno`;

export const iniciarWebpayService = async (id_usuario, id_pago) => {
    const pago = await pagoRepository.findOne({
        where: { id_pago: parseInt(id_pago) },
        relations: { usuario: true },
    });
    if (!pago || String(pago.usuario.id_usuario) !== String(id_usuario)) {
        throw { status: 404, message: "No encontramos ese pago." };
    }
    verificarQueSePuedePagar(pago);

    const orden = `CM${pago.id_pago}T${Date.now().toString(36)}`.slice(0, 26);
    const { token, url } = await crearTransaccionWebpay({
        orden,
        sesion: `U${id_usuario}`,
        monto: pago.monto,
        retorno: urlDeRetornoWebpay(),
    });
    await pagoRepository.update(pago.id_pago, { webpay_token: token, webpay_orden: orden });
    return { url, token };
};

const anularSinFallar = async (token, monto) => {
    try {
        await anularTransaccionWebpay(token, monto);
    } catch (error) {
        console.error("No se pudo anular el cobro en Webpay:", error.message);
    }
};

export const confirmarWebpayService = async ({ token_ws, TBK_TOKEN, TBK_ORDEN_COMPRA }) => {
    if (TBK_TOKEN || !token_ws) {
        const pago = TBK_TOKEN
            ? await pagoRepository.findOneBy({ webpay_token: String(TBK_TOKEN) })
            : TBK_ORDEN_COMPRA
              ? await pagoRepository.findOneBy({ webpay_orden: String(TBK_ORDEN_COMPRA) })
              : null;
        return { estado: TBK_TOKEN ? "cancelado" : "expirado", id_pago: pago?.id_pago };
    }

    const pago = await pagoRepository.findOne({
        where: { webpay_token: String(token_ws) },
        relations: { usuario: true, reserva: true, taller: true },
    });
    if (!pago) return { estado: "error" };
    if (pago.estado === "pagado") return { estado: "aprobado", id_pago: pago.id_pago };
    if (pago.estado !== "pendiente") return { estado: "no_disponible", id_pago: pago.id_pago };

    let resultado;
    try {
        resultado = await confirmarTransaccionWebpay(String(token_ws));
    } catch (error) {
        console.error("No se pudo confirmar el pago en Webpay:", error.message);
        return { estado: "error", id_pago: pago.id_pago };
    }

    const aprobado = resultado?.status === "AUTHORIZED" && resultado?.response_code === 0;
    if (!aprobado) return { estado: "rechazado", id_pago: pago.id_pago };

    const coincide = resultado.amount === pago.monto && resultado.buy_order === pago.webpay_orden;
    if (!coincide) {
        await anularSinFallar(String(token_ws), resultado.amount);
        return { estado: "error", id_pago: pago.id_pago };
    }

    const metodo = ["VD", "VP"].includes(resultado.payment_type_code) ? "debito" : "credito";
    const fecha_pago = new Date();
    const { affected } = await pagoRepository.update(
        { id_pago: pago.id_pago, estado: "pendiente" },
        { estado: "pagado", metodo, fecha_pago, motivo_rechazo: null }
    );
    if (!affected) {
        await anularSinFallar(String(token_ws), resultado.amount);
        return { estado: "no_disponible", id_pago: pago.id_pago };
    }

    await alAprobarse({ ...pago, estado: "pagado", metodo, fecha_pago }, detalleDelPago(pago));
    return { estado: "aprobado", id_pago: pago.id_pago };
};

{/* recordatorios */}

export const enviarRecordatoriosDePagosService = async () => {
    const fecha = hoy();
    const pendientes = await pagoRepository.find({
        where: { estado: "pendiente", tipo: TIPO_MENSUAL },
        relations: { usuario: true },
        select: {
            id_pago: true,
            concepto: true,
            periodo: true,
            vence: true,
            monto: true,
            usuario: { id_usuario: true, nombre: true, apellido: true },
        },
    });

    const staff = await idsPorRol(ROLES_STAFF);

    for (const p of pendientes) {
        const dias = diasEntre(fecha, p.vence);
        if (dias > DIAS_HABILITADO) continue;

        const periodo = nombreDelPeriodo(p.periodo);
        const base = { enlace: "/pagos" };
        let datos;

        if (dias < 0) {
            datos = {
                ...base,
                tipo: "pago_vencido",
                titulo: "Tu pago está vencido",
                mensaje: `El pago de ${p.concepto} (${periodo}) venció el ${fechaLarga(p.vence)}.`,
                clave: `pago-${p.id_pago}-vencido`,
            };
            await crearNotificacionParaVariosService(staff, {
                ...base,
                tipo: "pago_vencido",
                titulo: "Pago vencido",
                mensaje: `${p.usuario.nombre} ${p.usuario.apellido} no ha pagado ${p.concepto} (${periodo}).`,
                clave: `pago-${p.id_pago}-staff-vencido`,
            });
        } else if (dias === 0) {
            datos = {
                ...base,
                tipo: "pago_recordatorio",
                titulo: "Tu pago vence hoy",
                mensaje: `Hoy vence el pago de ${p.concepto} (${periodo}): ${plata(p.monto)}.`,
                clave: `pago-${p.id_pago}-hoy`,
            };
        } else if (dias <= DIAS_RECORDATORIO) {
            datos = {
                ...base,
                tipo: "pago_recordatorio",
                titulo: `Tu pago vence en ${dias} ${dias === 1 ? "día" : "días"}`,
                mensaje: `El pago de ${p.concepto} (${periodo}) vence el ${fechaLarga(p.vence)}: ${plata(p.monto)}.`,
                clave: `pago-${p.id_pago}-d3`,
            };
        } else {
            datos = {
                ...base,
                tipo: "pago_habilitado",
                titulo: "Ya puedes pagar tu taller",
                mensaje: `Se habilitó el pago de ${p.concepto} (${periodo}): ${plata(p.monto)}. Vence el ${fechaLarga(p.vence)}.`,
                clave: `pago-${p.id_pago}-habilitado`,
            };
        }

        await crearNotificacionService(p.usuario.id_usuario, datos);
    }
};

const CADA_MS = 10 * 60 * 1000;

export const procesarPagosService = async () => {
    try {
        await generarCuotasService();
        await enviarRecordatoriosDePagosService();
        await vencerReservasTaller0Service();
    } catch (error) {
        console.error("No se pudieron procesar los pagos:", error.message);
    }
};

export const iniciarTareasDePagos = () => {
    if (process.env.NODE_ENV === "test") return null;
    procesarPagosService();
    return setInterval(procesarPagosService, CADA_MS);
};