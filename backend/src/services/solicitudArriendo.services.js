import { AppDataSource } from "../config/configDb.js";
import SolicitudArriendoEntity from "../entities/solicitudArriendo.entity.js";
import TallerEntity from "../entities/taller.entity.js";
import AsignacionTallerEntity from "../entities/asignacionTaller.entity.js";
import { ahoraEnChile } from "../helpers/horarios.helper.js";
import {
    MAX_MESES_POR_ARRIENDO,
    MESES_VISIBLES,
    diferenciaMeses,
    listaDeMeses,
} from "../helpers/meses.helper.js";
import { ascenderRolService } from "./usuario.services.js";
import { crearArriendoService, getDisponibilidadArriendosService } from "./arriendo.services.js";
import {
    ROLES_STAFF,
    crearNotificacionService,
    crearNotificacionParaVariosService,
    idsPorRol,
} from "./notificacion.services.js";

const solicitudRepository = AppDataSource.getRepository(SolicitudArriendoEntity);
const tallerRepository = AppDataSource.getRepository(TallerEntity);
const asignacionRepository = AppDataSource.getRepository(AsignacionTallerEntity);

export const ESTADOS_SOLICITUD = ["pendiente", "aprobada", "rechazada"];
const MAX_PENDIENTES_POR_USUARIO = 3;

const mesActualEnChile = () => ahoraEnChile().fecha.slice(0, 7);

const mesLargo = (fecha) =>
    new Date(`${String(fecha).slice(0, 7)}-01T12:00:00`).toLocaleDateString("es-CL", {
        month: "long",
        year: "numeric",
    });

const idValido = (valor) => {
    const n = Number(valor);
    return Number.isInteger(n) && n > 0 ? n : null;
};

export const crearSolicitudService = async (id_usuario, datos) => {
    const taller = await tallerRepository.findOneBy({ id_taller: parseInt(datos.id_taller) });
    if (!taller) throw { status: 404, message: "Taller no encontrado." };
    if (taller.tipo_arriendo !== "mensual") throw { status: 400, message: "Este taller no se arrienda por mes." };
    if (!taller.disponible) throw { status: 409, message: "Este taller no está disponible por ahora." };

    const diferencia = diferenciaMeses(mesActualEnChile(), datos.mes_inicio);
    if (diferencia < 0) throw { status: 400, message: "No puedes pedir un mes que ya pasó." };
    if (diferencia >= MESES_VISIBLES) {
        throw { status: 400, message: `Solo puedes pedir hasta ${MESES_VISIBLES} meses hacia adelante.` };
    }
    if (datos.meses < 1 || datos.meses > MAX_MESES_POR_ARRIENDO) {
        throw { status: 400, message: `Puedes pedir de 1 a ${MAX_MESES_POR_ARRIENDO} meses seguidos.` };
    }

    const asignado = await asignacionRepository.count({
        where: { activa: true, taller: { id_taller: taller.id_taller } },
    });
    if (asignado > 0) {
        throw { status: 409, message: "Este taller está asignado a un residente y no se puede arrendar." };
    }

    const disp = await getDisponibilidadArriendosService(MESES_VISIBLES);
    const ocupados = new Set(disp.ocupados[taller.id_taller] || []);
    if (listaDeMeses(datos.mes_inicio, datos.meses).some((m) => ocupados.has(m))) {
        throw { status: 409, message: "Alguno de esos meses ya está arrendado. Elige otro período." };
    }

    const pendientes = await solicitudRepository.find({
        where: { usuario: { id_usuario: parseInt(id_usuario) }, estado: "pendiente" },
        relations: ["taller"],
    });
    if (pendientes.some((s) => s.taller.id_taller === taller.id_taller)) {
        throw { status: 409, message: "Ya tienes una solicitud pendiente para este taller." };
    }
    if (pendientes.length >= MAX_PENDIENTES_POR_USUARIO) {
        throw { status: 409, message: `Puedes tener hasta ${MAX_PENDIENTES_POR_USUARIO} solicitudes pendientes a la vez.` };
    }

    const guardada = await solicitudRepository.save(
        solicitudRepository.create({
            mes_inicio: `${datos.mes_inicio}-01`,
            meses: datos.meses,
            nombre: datos.nombre,
            apellido: datos.apellido,
            rut: datos.rut,
            email: datos.email,
            telefono: datos.telefono,
            rubro: datos.rubro,
            redes: datos.redes || null,
            descripcion: datos.descripcion,
            estado: "pendiente",
            taller: { id_taller: taller.id_taller },
            usuario: { id_usuario: parseInt(id_usuario) },
        })
    );

    try {
        await crearNotificacionParaVariosService(await idsPorRol(ROLES_STAFF), {
            tipo: "solicitud_arriendo_nueva",
            titulo: "Nueva solicitud de arriendo",
            mensaje: `${datos.nombre} ${datos.apellido} quiere arrendar el ${taller.nombre} desde ${mesLargo(datos.mes_inicio)}.`,
            enlace: "/pagos?pestana=solicitudes",
        });
    } catch (error) {
        console.error("No se pudo avisar al equipo de la solicitud:", error.message);
    }

    return { id_solicitud: guardada.id_solicitud, estado: guardada.estado };
};

export const getMisSolicitudesService = async (id_usuario) =>
    await solicitudRepository.find({
        where: { usuario: { id_usuario: parseInt(id_usuario) } },
        relations: ["taller"],
        order: { created_at: "DESC" },
    });

export const getSolicitudesService = async ({ estado = "pendiente", page = 1, limit = 10 }) => {
    const qb = solicitudRepository
        .createQueryBuilder("s")
        .leftJoin("s.usuario", "u")
        .leftJoin("s.taller", "t")
        .addSelect(["u.id_usuario", "u.nombre", "u.apellido", "t.id_taller", "t.nombre"]);

    if (estado !== "todas") qb.where("s.estado = :estado", { estado });

    const [solicitudes, total] = await qb
        .orderBy("s.created_at", estado === "pendiente" ? "ASC" : "DESC")
        .skip((page - 1) * limit)
        .take(limit)
        .getManyAndCount();

    const cuentas = { todas: 0 };
    for (const e of ESTADOS_SOLICITUD) {
        cuentas[e] = await solicitudRepository.countBy({ estado: e });
        cuentas.todas += cuentas[e];
    }

    return { solicitudes, total, page, limit, totalPages: Math.max(1, Math.ceil(total / limit)), cuentas };
};

export const resolverSolicitudService = async (id_solicitud, { accion, motivo }) => {
    const id = idValido(id_solicitud);
    const solicitud = id
        ? await solicitudRepository.findOne({ where: { id_solicitud: id }, relations: ["usuario", "taller"] })
        : null;

    if (!solicitud) throw { status: 404, message: "Solicitud no encontrada." };
    if (solicitud.estado !== "pendiente") throw { status: 409, message: "Esta solicitud ya fue revisada." };

    const nombreTaller = solicitud.taller.nombre;
    const desde = mesLargo(solicitud.mes_inicio);

    const reclamada = await solicitudRepository.update(
        { id_solicitud: id, estado: "pendiente" },
        {
            estado: accion === "aprobar" ? "aprobada" : "rechazada",
            motivo_rechazo: accion === "rechazar" ? motivo : null,
            revisada_en: new Date(),
        }
    );
    if (!reclamada.affected) throw { status: 409, message: "Esta solicitud ya fue revisada." };

    if (accion === "rechazar") {
        await crearNotificacionService(solicitud.usuario.id_usuario, {
            tipo: "solicitud_arriendo_rechazada",
            titulo: "Tu solicitud de arriendo no fue aprobada",
            mensaje: `Tu solicitud para el ${nombreTaller} desde ${desde} no fue aprobada. Motivo: ${motivo}`,
            enlace: "/talleres",
        });
        return { message: "Solicitud rechazada." };
    }

    let arriendo;
    try {
        arriendo = await crearArriendoService(solicitud.usuario.id_usuario, {
            id_taller: solicitud.taller.id_taller,
            mes_inicio: String(solicitud.mes_inicio).slice(0, 7),
            meses: solicitud.meses,
        });
    } catch (error) {
        await solicitudRepository.update(
            { id_solicitud: id },
            { estado: "pendiente", motivo_rechazo: null, revisada_en: null }
        );
        throw error;
    }

    await solicitudRepository.update({ id_solicitud: id }, { id_arriendo: arriendo.id_arriendo });

    /* quien arrienda un taller pasa a ser Residente; si falla, la aprobación igual queda hecha */
    try {
        await ascenderRolService(solicitud.usuario.id_usuario, "Residente");
    } catch (error) {
        console.error("No se pudo asignar el rol Residente:", error.message);
    }

    await crearNotificacionService(solicitud.usuario.id_usuario, {
        tipo: "solicitud_arriendo_aprobada",
        titulo: "¡Aprobamos tu solicitud de arriendo!",
        mensaje: `Tu arriendo del ${nombreTaller} quedó confirmado desde ${desde}. Ahora tu cuenta tiene rol Residente y puedes ver tus pagos en la sección Pagos.`,
        enlace: "/pagos",
    });

    return { message: "Solicitud aprobada. El arriendo quedó confirmado." };
};

export const cancelarSolicitudService = async (id_solicitud, id_usuario) => {
    const id = idValido(id_solicitud);
    const solicitud = id
        ? await solicitudRepository.findOne({ where: { id_solicitud: id }, relations: ["usuario"] })
        : null;

    if (!solicitud) throw { status: 404, message: "Solicitud no encontrada." };
    if (String(solicitud.usuario.id_usuario) !== String(id_usuario)) {
        throw { status: 403, message: "No puedes cancelar una solicitud que no es tuya." };
    }

    const resultado = await solicitudRepository.update({ id_solicitud: id, estado: "pendiente" }, { estado: "cancelada" });
    if (!resultado.affected) throw { status: 409, message: "Esta solicitud ya fue revisada." };

    return true;
};