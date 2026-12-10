import { Between } from "typeorm";
import { AppDataSource } from "../config/configDb.js";
import PagoEntity from "../entities/pago.entity.js";
import AsignacionTallerEntity from "../entities/asignacionTaller.entity.js";
import ArriendoEntity from "../entities/arriendo.entity.js";
import TallerEntity from "../entities/taller.entity.js";
import UsuarioEntity from "../entities/usuario.entity.js";
import { ahoraEnChile } from "../helpers/horarios.helper.js";
import {
    DIAS_HABILITADO,
    DIAS_RECORDATORIO,
    diasEntre,
    fechaLarga,
    nombreDelPeriodo,
    numeroDeComprobante,
    periodoDe,
    primerVencimiento,
    siguienteVencimiento,
    sumarDias,
    venceEn,
} from "../helpers/pagos.helper.js";
import { borrarComprobante } from "../upload/comprobante.upload.js";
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
const plata = (n) => `$${Number(n).toLocaleString("es-CL")}`;
const esStaff = (rol) => ROLES_STAFF.includes(rol);

export const estadoVisible = (pago, fecha = hoy()) =>
    pago.estado === "pendiente" && String(pago.vence) < fecha ? "vencido" : pago.estado;

const presentar = (pago, fecha = hoy()) => {
    const { comprobante, ...resto } = pago;
    const dias = diasEntre(fecha, pago.vence);
    return {
        ...resto,
        numero: numeroDeComprobante(pago.id_pago),
        periodo_nombre: nombreDelPeriodo(pago.periodo),
        vence_texto: fechaLarga(pago.vence),
        estado_visible: estadoVisible(pago, fecha),
        dias_para_vencer: dias,
        habilitado: pago.estado === "pendiente" && dias <= DIAS_HABILITADO,
        tiene_comprobante: Boolean(comprobante),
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
        select: { id_asignacion: true, taller: { id_taller: true }, usuario: { id_usuario: true } },
    });
    const tallerOcupado = new Set(activas.map((a) => a.taller.id_taller));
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
        talleres: talleres.filter((t) => !tallerOcupado.has(t.id_taller)),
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

export const asignarTallerService = async ({ id_usuario, id_taller, monto_mensual, dia_vencimiento, fecha_inicio }) => {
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

        const delTaller = await repo.count({ where: { activa: true, taller: { id_taller: taller.id_taller } } });
        if (delTaller > 0) throw { status: 409, message: "Este taller ya está asignado a otra persona." };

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

        return await repo.save(
            repo.create({
                monto_mensual: monto_mensual ?? taller.precio,
                dia_vencimiento,
                fecha_inicio,
                activa: true,
                taller: { id_taller: taller.id_taller },
                usuario: { id_usuario: usuario.id_usuario },
            })
        );
    });

    await generarCuotasDeAsignacion({
        ...guardada,
        taller: { id_taller: taller.id_taller, nombre: taller.nombre },
        usuario: { id_usuario: usuario.id_usuario },
    });

    await crearNotificacionService(usuario.id_usuario, {
        tipo: "taller_asignado",
        titulo: "Te asignaron un taller",
        mensaje: `Ahora tienes el ${taller.nombre}. Revisa los pagos mensuales en la sección Pagos.`,
        enlace: "/pagos",
    });

    return guardada;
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

/* ---------- residente ---------- */

export const getMisPagosService = async (id_usuario) => {
    const fecha = hoy();
    const asignacion = await asignacionRepository.findOne({
        where: { usuario: { id_usuario: parseInt(id_usuario) }, activa: true },
        relations: { taller: true },
    });

    const pagos = await pagoRepository.find({
        where: { usuario: { id_usuario: parseInt(id_usuario) } },
        order: { vence: "DESC", id_pago: "DESC" },
    });

    const abiertos = pagos
        .filter((p) => p.estado === "pendiente" || p.estado === "por_revisar")
        .sort((a, b) => String(a.vence).localeCompare(String(b.vence)));
    const cuotaActual = abiertos[0] || null;

    const historial = pagos.filter(
        (p) => p.estado === "pagado" || (p.estado === "por_revisar" && p.id_pago !== cuotaActual?.id_pago)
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
        cuota_actual: cuotaActual ? presentar(cuotaActual, fecha) : null,
        historial: historial.map((p) => presentar(p, fecha)),
        datos_transferencia: datosTransferencia(),
        dias_habilitado: DIAS_HABILITADO,
    };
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
    if (pago.estado !== "pendiente") {
        throw { status: 409, message: "Este pago ya fue enviado o confirmado." };
    }
    if (diasEntre(hoy(), pago.vence) > DIAS_HABILITADO) {
        throw { status: 409, message: `El pago se habilita ${DIAS_HABILITADO} días antes del vencimiento.` };
    }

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

/* ---------- archivos ---------- */

const pagoConPermiso = async (id_pago, usuario) => {
    const pago = await pagoRepository.findOne({
        where: { id_pago: parseInt(id_pago) },
        relations: { usuario: true },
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

export const getDatosBoletaService = async (id_pago, usuario) => {
    const pago = await pagoConPermiso(id_pago, usuario);
    if (pago.estado !== "pagado") throw { status: 409, message: "La boleta estará disponible cuando se confirme el pago." };

    const persona = await usuarioRepository.findOneBy({ id_usuario: pago.usuario.id_usuario });
    return {
        numero: numeroDeComprobante(pago.id_pago),
        residente: persona ? `${persona.nombre} ${persona.apellido}`.trim() : "",
        email: persona?.email || "",
        concepto: pago.concepto,
        periodo: nombreDelPeriodo(pago.periodo),
        vence: fechaLarga(pago.vence),
        metodo: pago.metodo,
        fecha_pago: pago.fecha_pago,
        monto: pago.monto,
    };
};

/* ---------- administración ---------- */

export const revisarPagoService = async (id_pago, { accion, motivo }, id_revisor) => {
    const pago = await pagoRepository.findOne({
        where: { id_pago: parseInt(id_pago) },
        relations: { usuario: true },
    });
    if (!pago) throw { status: 404, message: "No encontramos ese pago." };
    if (pago.estado !== "por_revisar") {
        throw { status: 409, message: "Este pago no está esperando revisión." };
    }

    const id_destino = pago.usuario.id_usuario;
    const detalle = `${pago.concepto}, ${nombreDelPeriodo(pago.periodo)}`;

    if (accion === "aprobar") {
        await pagoRepository.update(pago.id_pago, {
            estado: "pagado",
            fecha_pago: new Date(),
            id_revisor: parseInt(id_revisor),
            motivo_rechazo: null,
        });
        await crearNotificacionService(id_destino, {
            tipo: "pago_confirmado",
            titulo: "Pago confirmado",
            mensaje: `Confirmamos tu pago de ${detalle}. Tu boleta ya está en el historial.`,
            enlace: "/pagos",
        });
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

    return presentar(await pagoRepository.findOneBy({ id_pago: pago.id_pago }));
};

export const getPagosAdminService = async ({ mes, estado = "", q = "", page = 1, limit = 10 }) => {
    const fecha = hoy();
    const mesFiltro = mes === undefined ? fecha.slice(0, 7) : mes;

    const qb = pagoRepository
        .createQueryBuilder("p")
        .innerJoin("p.usuario", "u")
        .leftJoin("p.taller", "t")
        .select([
            "p.id_pago",
            "p.tipo",
            "p.concepto",
            "p.periodo",
            "p.vence",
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
        ]);

    let rango = null;
    if (mesFiltro) {
        rango = rangoDelMes(mesFiltro);
        qb.andWhere("p.vence >= :desde AND p.vence <= :hasta", rango);
    }
    if (estado === "vencido") qb.andWhere("p.estado = 'pendiente' AND p.vence < :hoy", { hoy: fecha });
    else if (estado === "pendiente") qb.andWhere("p.estado = 'pendiente' AND p.vence >= :hoy", { hoy: fecha });
    else if (estado) qb.andWhere("p.estado = :estado", { estado });
    if (q) {
        qb.andWhere(
            "(u.nombre ILIKE :q OR u.apellido ILIKE :q OR CONCAT(u.nombre, ' ', u.apellido) ILIKE :q OR p.concepto ILIKE :q)",
            { q: `%${q}%` }
        );
    }

    const [pagos, total] = await qb
        .orderBy("p.vence", "DESC")
        .addOrderBy("p.id_pago", "DESC")
        .skip((page - 1) * limit)
        .take(limit)
        .getManyAndCount();

    const delMes = await pagoRepository.find({
        where: rango ? { vence: Between(rango.desde, rango.hasta) } : {},
        select: { id_pago: true, monto: true, estado: true, vence: true },
    });
    const kpis = { recaudado: 0, pendiente: 0, vencido: 0, por_revisar: 0, pagados: 0, total: delMes.length };
    for (const p of delMes) {
        const visible = estadoVisible(p, fecha);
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

/* ---------- recordatorios y tarea periódica ---------- */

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

const CADA_MS = 60 * 60 * 1000;

export const procesarPagosService = async () => {
    try {
        await generarCuotasService();
        await enviarRecordatoriosDePagosService();
    } catch (error) {
        console.error("No se pudieron procesar los pagos:", error.message);
    }
};

export const iniciarTareasDePagos = () => {
    if (process.env.NODE_ENV === "test") return null;
    procesarPagosService();
    return setInterval(procesarPagosService, CADA_MS);
};