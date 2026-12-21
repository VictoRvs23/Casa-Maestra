import fs from "fs";
import path from "path";
import { In, Not } from "typeorm";
import { AppDataSource } from "../config/configDb.js";
import EventoEntity from "../entities/evento.entity.js";
import EventoImagenEntity from "../entities/eventoImagen.entity.js";
import SolicitudExpositorEntity from "../entities/solicitudExpositor.entity.js";
import UsuarioEntity from "../entities/usuario.entity.js";
import { ahoraEnChile } from "../helpers/horarios.helper.js";
import { borrarImagenEvento } from "../upload/evento.upload.js";
import { FRONTEND_URL } from "../config/configEnv.js";
import { enviarCorreo, correoActivo, plantillaEvento } from "./correo.services.js";
import {
    ROLES_STAFF,
    crearNotificacionService,
    crearNotificacionParaVariosService,
    idsPorRol,
} from "./notificacion.services.js";

const eventoRepository = AppDataSource.getRepository(EventoEntity);
const imagenRepository = AppDataSource.getRepository(EventoImagenEntity);
const solicitudRepository = AppDataSource.getRepository(SolicitudExpositorEntity);
const usuarioRepository = AppDataSource.getRepository(UsuarioEntity);

export const MAX_FOTOS_GALERIA = 12;
const MAX_PENDIENTES_POR_USUARIO = 3;
const ORDEN_ESTADOS = { proximamente: 0, aplazado: 1, terminado: 2 };

const hoy = () => ahoraEnChile().fecha;
const dia = (f) => String(f).slice(0, 10);

const fechaLarga = (f) =>
    new Date(`${dia(f)}T12:00:00`).toLocaleDateString("es-CL", {
        weekday: "long",
        day: "numeric",
        month: "long",
        year: "numeric",
    });

const rangoLegible = (e) =>
    dia(e.fecha_inicio) === dia(e.fecha_fin)
        ? fechaLarga(e.fecha_inicio)
        : `del ${fechaLarga(e.fecha_inicio)} al ${fechaLarga(e.fecha_fin)}`;

const idValido = (valor) => {
    const n = Number(valor);
    return Number.isInteger(n) && n > 0 ? n : null;
};

export const estadoVisible = (evento, fecha = hoy()) =>
    evento.estado === "proximamente" && dia(evento.fecha_fin) < fecha ? "terminado" : evento.estado;

const aVista = (e, extra = {}) => ({
    id_evento: e.id_evento,
    titulo: e.titulo,
    descripcion: e.descripcion,
    fecha_inicio: dia(e.fecha_inicio),
    fecha_fin: dia(e.fecha_fin),
    multi_dia: dia(e.fecha_inicio) !== dia(e.fecha_fin),
    hora_inicio: e.hora_inicio,
    hora_fin: e.hora_fin,
    lugar: e.lugar,
    estado: estadoVisible(e),
    estado_guardado: e.estado,
    motivo_aplazo: e.motivo_aplazo,
    fecha_anterior: e.fecha_anterior ? dia(e.fecha_anterior) : null,
    participan_residentes: e.participan_residentes,
    acepta_expositores: e.acepta_expositores,
    imagen: e.imagen,
    ...extra,
});

const contarExpositores = async (ids) => {
    if (!ids.length) return {};
    const filas = await solicitudRepository
        .createQueryBuilder("s")
        .select("s.id_evento", "id_evento")
        .addSelect("COUNT(*)", "total")
        .where("s.estado = 'aprobada' AND s.id_evento IN (:...ids)", { ids })
        .groupBy("s.id_evento")
        .getRawMany();
    return Object.fromEntries(filas.map((f) => [f.id_evento, Number(f.total)]));
};

const ordenar = (lista) =>
    lista.sort((a, b) => {
        if (ORDEN_ESTADOS[a.estado] !== ORDEN_ESTADOS[b.estado]) return ORDEN_ESTADOS[a.estado] - ORDEN_ESTADOS[b.estado];
        return a.estado === "terminado"
            ? b.fecha_inicio.localeCompare(a.fecha_inicio)
            : a.fecha_inicio.localeCompare(b.fecha_inicio);
    });

export const getEventosService = async ({ estado = "" } = {}) => {
    const eventos = await eventoRepository.find();
    const conteos = await contarExpositores(eventos.map((e) => e.id_evento));
    let lista = eventos.map((e) => aVista(e, { expositores: conteos[e.id_evento] || 0 }));
    if (estado) lista = lista.filter((e) => e.estado === estado);
    return ordenar(lista);
};

export const getEventoService = async (id) => {
    const id_evento = idValido(id);
    const evento = id_evento && (await eventoRepository.findOneBy({ id_evento }));
    if (!evento) throw { status: 404, message: "Evento no encontrado." };

    const imagenes = await imagenRepository.find({ where: { evento: { id_evento } }, order: { created_at: "ASC", id_imagen: "ASC" } });
    const expositores = await solicitudRepository.find({
        where: { evento: { id_evento }, estado: "aprobada" },
        select: { id_solicitud: true, emprendimiento: true, rubro: true, redes: true },
        order: { revisada_en: "ASC" },
    });

    return {
        ...aVista(evento, { expositores: expositores.length }),
        galeria: imagenes.map((i) => ({ id_imagen: i.id_imagen, ruta: i.ruta })),
        maximo_galeria: MAX_FOTOS_GALERIA,
        lista_expositores: expositores.map((s) => ({
            emprendimiento: s.emprendimiento,
            rubro: s.rubro,
            redes: s.redes,
        })),
    };
};

const destinatarios = async () =>
    await usuarioRepository.find({
        where: { rol: Not(In(ROLES_STAFF)) },
        select: { id_usuario: true, nombre: true, email: true },
    });

const enviarAvisos = async (evento, { etiqueta, intro, asunto }) => {
    if (!correoActivo()) return;
    const personas = await destinatarios();
    const visible = estadoVisible(evento);
    const datos = [
        ["Fecha", visible === "aplazado" ? "Nueva fecha por confirmar" : rangoLegible(evento)],
        ["Horario", `${evento.hora_inicio} a ${evento.hora_fin}`],
        ["Lugar", evento.lugar],
    ];
    if (visible === "aplazado" && evento.motivo_aplazo) datos.push(["Motivo", evento.motivo_aplazo]);

    const rutaAfiche = evento.imagen ? path.resolve(String(evento.imagen).slice(1)) : null;
    const conImagen = Boolean(rutaAfiche && fs.existsSync(rutaAfiche));
    const adjuntos = conImagen ? [{ filename: path.basename(rutaAfiche), path: rutaAfiche, cid: "afiche-evento" }] : undefined;

    for (const persona of personas) {
        if (!persona.email) continue;
        const { html, texto } = plantillaEvento({
            nombre: persona.nombre,
            etiqueta,
            titulo: evento.titulo,
            intro,
            datos,
            conImagen,
            url: `${FRONTEND_URL}/eventos/${evento.id_evento}`,
        });
        await enviarCorreo({ para: persona.email, asunto, html, texto, adjuntos });
    }
};

const avisarEnSegundoPlano = (evento, datos) => {
    enviarAvisos(evento, datos).catch((error) => console.error("No se pudieron enviar los avisos del evento:", error.message));
};

const validarFechas = (d, estado) => {
    const fin = d.fecha_fin || d.fecha_inicio;
    if (fin < d.fecha_inicio) throw { status: 400, message: "La fecha de término no puede ser anterior a la de inicio." };
    if (fin === d.fecha_inicio && d.hora_fin <= d.hora_inicio) {
        throw { status: 400, message: "La hora de término debe ser posterior a la de inicio." };
    }
    if (estado === "proximamente" && fin < hoy()) {
        throw { status: 400, message: "Esa fecha ya pasó. Si el evento ya ocurrió, márcalo como Terminado." };
    }
    return fin;
};

export const crearEventoService = async (datos, archivo) => {
    const fecha_fin = validarFechas(datos, datos.estado);

    const evento = await eventoRepository.save(
        eventoRepository.create({
            titulo: datos.titulo,
            descripcion: datos.descripcion,
            fecha_inicio: datos.fecha_inicio,
            fecha_fin,
            hora_inicio: datos.hora_inicio,
            hora_fin: datos.hora_fin,
            lugar: datos.lugar,
            estado: datos.estado,
            motivo_aplazo: datos.estado === "aplazado" ? datos.motivo_aplazo : null,
            fecha_anterior: null,
            participan_residentes: datos.participan_residentes,
            acepta_expositores: datos.acepta_expositores,
            imagen: archivo ? `/uploads/eventos/${archivo.filename}` : null,
        })
    );

    if (datos.avisar && evento.estado !== "terminado") {
        avisarEnSegundoPlano(evento, {
            etiqueta: "Nuevo evento",
            intro: "Tenemos un nuevo evento en Casa Maestra. Aquí van los datos:",
            asunto: `Nuevo evento en Casa Maestra: ${evento.titulo}`,
        });
    }
    return aVista(evento, { expositores: 0 });
};

export const actualizarEventoService = async (id, datos, archivo) => {
    const id_evento = idValido(id);
    const evento = id_evento && (await eventoRepository.findOneBy({ id_evento }));
    if (!evento) {
        if (archivo) await borrarImagenEvento(`/uploads/eventos/${archivo.filename}`);
        throw { status: 404, message: "Evento no encontrado." };
    }

    let fecha_fin;
    try {
        fecha_fin = validarFechas(datos, datos.estado);
    } catch (error) {
        if (archivo) await borrarImagenEvento(`/uploads/eventos/${archivo.filename}`);
        throw error;
    }

    const antes = {
        fecha_inicio: dia(evento.fecha_inicio),
        fecha_fin: dia(evento.fecha_fin),
        hora_inicio: evento.hora_inicio,
        hora_fin: evento.hora_fin,
        lugar: evento.lugar,
        estado: evento.estado,
    };

    const cambios = {
        titulo: datos.titulo,
        descripcion: datos.descripcion,
        fecha_inicio: datos.fecha_inicio,
        fecha_fin,
        hora_inicio: datos.hora_inicio,
        hora_fin: datos.hora_fin,
        lugar: datos.lugar,
        estado: datos.estado,
        participan_residentes: datos.participan_residentes,
        acepta_expositores: datos.acepta_expositores,
    };

    if (datos.estado === "aplazado") {
        cambios.motivo_aplazo = datos.motivo_aplazo;
        cambios.fecha_anterior = evento.estado === "aplazado" ? evento.fecha_anterior : antes.fecha_inicio;
    } else {
        cambios.motivo_aplazo = null;
        cambios.fecha_anterior = null;
    }

    const imagenVieja = evento.imagen;
    if (archivo) cambios.imagen = `/uploads/eventos/${archivo.filename}`;

    await eventoRepository.update(id_evento, cambios);
    if (archivo) await borrarImagenEvento(imagenVieja);

    const actualizado = await eventoRepository.findOneBy({ id_evento });

    const cambioAlgoImportante = Object.keys(antes).some((k) => String(antes[k]) !== String(k === "fecha_fin" ? fecha_fin : cambios[k]));
    if (datos.avisar && cambioAlgoImportante && actualizado.estado !== "terminado") {
        const aplazado = actualizado.estado === "aplazado";
        avisarEnSegundoPlano(actualizado, {
            etiqueta: aplazado ? "Evento aplazado" : "Cambios en el evento",
            intro: aplazado
                ? "Tuvimos que aplazar este evento. Te avisaremos apenas se confirme la nueva fecha."
                : "Hubo cambios en este evento. Estos son los datos actualizados:",
            asunto: aplazado
                ? `Aplazamos el evento: ${actualizado.titulo}`
                : `Cambios en el evento: ${actualizado.titulo}`,
        });
    }

    return aVista(actualizado);
};

export const eliminarEventoService = async (id) => {
    const id_evento = idValido(id);
    const evento = id_evento && (await eventoRepository.findOneBy({ id_evento }));
    if (!evento) throw { status: 404, message: "Evento no encontrado." };

    const fotos = await imagenRepository.find({ where: { evento: { id_evento } } });
    await eventoRepository.delete(id_evento);

    await borrarImagenEvento(evento.imagen);
    for (const f of fotos) await borrarImagenEvento(f.ruta);
};

const listaGaleria = async (id_evento) => {
    const fotos = await imagenRepository.find({ where: { evento: { id_evento } }, order: { created_at: "ASC", id_imagen: "ASC" } });
    return { galeria: fotos.map((i) => ({ id_imagen: i.id_imagen, ruta: i.ruta })), maximo_galeria: MAX_FOTOS_GALERIA };
};

export const getGaleriaService = async (id) => {
    const id_evento = idValido(id);
    if (!id_evento || !(await eventoRepository.existsBy({ id_evento }))) throw { status: 404, message: "Evento no encontrado." };
    return await listaGaleria(id_evento);
};

export const agregarFotoGaleriaService = async (id, archivo) => {
    const id_evento = idValido(id);
    const evento = id_evento && (await eventoRepository.findOneBy({ id_evento }));
    if (!evento) {
        if (archivo) await borrarImagenEvento(`/uploads/eventos/${archivo.filename}`);
        throw { status: 404, message: "Evento no encontrado." };
    }

    const rechazar = async (status, message) => {
        await borrarImagenEvento(`/uploads/eventos/${archivo.filename}`);
        throw { status, message };
    };
    if (!archivo) throw { status: 400, message: "Debes subir una imagen." };
    if (estadoVisible(evento) !== "terminado") await rechazar(409, "Las fotos del evento se agregan cuando ya terminó.");
    if ((await imagenRepository.count({ where: { evento: { id_evento } } })) >= MAX_FOTOS_GALERIA) {
        await rechazar(409, `Puedes subir hasta ${MAX_FOTOS_GALERIA} fotos por evento.`);
    }

    await imagenRepository.save(imagenRepository.create({ ruta: `/uploads/eventos/${archivo.filename}`, evento: { id_evento } }));
    return await listaGaleria(id_evento);
};

export const eliminarFotoGaleriaService = async (id, id_imagen) => {
    const id_evento = idValido(id);
    const idFoto = idValido(id_imagen);
    const foto = id_evento && idFoto && (await imagenRepository.findOne({ where: { id_imagen: idFoto, evento: { id_evento } } }));
    if (!foto) throw { status: 404, message: "Foto no encontrada." };

    await imagenRepository.delete(foto.id_imagen);
    await borrarImagenEvento(foto.ruta);
    return await listaGaleria(id_evento);
};

export const crearSolicitudExpositorService = async (id_usuario, datos) => {
    const evento = await eventoRepository.findOneBy({ id_evento: parseInt(datos.id_evento) });
    if (!evento) throw { status: 404, message: "Evento no encontrado." };
    if (!evento.acepta_expositores) throw { status: 409, message: "Este evento no recibe solicitudes de expositores." };
    if (estadoVisible(evento) === "terminado") throw { status: 409, message: "Este evento ya terminó." };

    const pendientes = await solicitudRepository.find({
        where: { usuario: { id_usuario: parseInt(id_usuario) }, estado: "pendiente" },
        relations: ["evento"],
    });
    if (pendientes.some((s) => s.evento.id_evento === evento.id_evento)) {
        throw { status: 409, message: "Ya tienes una solicitud pendiente para este evento." };
    }
    if (pendientes.length >= MAX_PENDIENTES_POR_USUARIO) {
        throw { status: 409, message: `Puedes tener hasta ${MAX_PENDIENTES_POR_USUARIO} solicitudes pendientes a la vez.` };
    }
    const yaAprobada = await solicitudRepository.existsBy({
        usuario: { id_usuario: parseInt(id_usuario) },
        evento: { id_evento: evento.id_evento },
        estado: "aprobada",
    });
    if (yaAprobada) throw { status: 409, message: "Ya eres expositor de este evento." };

    const guardada = await solicitudRepository.save(
        solicitudRepository.create({
            nombre: datos.nombre,
            apellido: datos.apellido,
            email: datos.email,
            telefono: datos.telefono,
            emprendimiento: datos.emprendimiento,
            rubro: datos.rubro,
            redes: datos.redes || null,
            descripcion: datos.descripcion,
            estado: "pendiente",
            evento: { id_evento: evento.id_evento },
            usuario: { id_usuario: parseInt(id_usuario) },
        })
    );

    try {
        await crearNotificacionParaVariosService(await idsPorRol(ROLES_STAFF), {
            tipo: "solicitud_expositor_nueva",
            titulo: "Nueva solicitud de expositor",
            mensaje: `${datos.emprendimiento} quiere participar en ${evento.titulo}.`,
            enlace: "/eventos/gestionar?pestana=solicitudes",
        });
    } catch (error) {
        console.error("No se pudo avisar al equipo de la solicitud:", error.message);
    }

    return { id_solicitud: guardada.id_solicitud, estado: guardada.estado };
};

export const getMisSolicitudesExpositorService = async (id_usuario) => {
    const lista = await solicitudRepository.find({
        where: { usuario: { id_usuario: parseInt(id_usuario) } },
        relations: ["evento"],
        order: { created_at: "DESC" },
    });
    return lista.map((s) => ({
        id_solicitud: s.id_solicitud,
        emprendimiento: s.emprendimiento,
        rubro: s.rubro,
        descripcion: s.descripcion,
        estado: s.estado,
        motivo_rechazo: s.motivo_rechazo,
        revisada_en: s.revisada_en,
        created_at: s.created_at,
        evento: { id_evento: s.evento.id_evento, titulo: s.evento.titulo, fecha_inicio: dia(s.evento.fecha_inicio) },
    }));
};

export const getSolicitudesExpositorService = async ({ estado = "pendiente", page = 1, limit = 10 }) => {
    const qb = solicitudRepository
        .createQueryBuilder("s")
        .leftJoin("s.usuario", "u")
        .leftJoin("s.evento", "e")
        .addSelect(["u.id_usuario", "u.nombre", "u.apellido", "e.id_evento", "e.titulo", "e.fecha_inicio"]);

    if (estado !== "todas") qb.where("s.estado = :estado", { estado });

    const [solicitudes, total] = await qb
        .orderBy("s.created_at", estado === "pendiente" ? "ASC" : "DESC")
        .skip((page - 1) * limit)
        .take(limit)
        .getManyAndCount();

    const cuentas = { todas: 0 };
    for (const e of ["pendiente", "aprobada", "rechazada"]) {
        cuentas[e] = await solicitudRepository.countBy({ estado: e });
        cuentas.todas += cuentas[e];
    }

    return { solicitudes, total, page, limit, totalPages: Math.max(1, Math.ceil(total / limit)), cuentas };
};

export const resolverSolicitudExpositorService = async (id, { accion, motivo }) => {
    const id_solicitud = idValido(id);
    const solicitud =
        id_solicitud && (await solicitudRepository.findOne({ where: { id_solicitud }, relations: ["evento", "usuario"] }));
    if (!solicitud) throw { status: 404, message: "Solicitud no encontrada." };
    if (solicitud.estado !== "pendiente") throw { status: 409, message: "Esta solicitud ya fue respondida." };

    const aprobar = accion === "aprobar";
    if (aprobar && estadoVisible(solicitud.evento) === "terminado") {
        throw { status: 409, message: "Ese evento ya terminó. Puedes rechazar la solicitud." };
    }

    await solicitudRepository.update(id_solicitud, {
        estado: aprobar ? "aprobada" : "rechazada",
        motivo_rechazo: aprobar ? null : motivo,
        revisada_en: new Date(),
    });

    await crearNotificacionService(solicitud.usuario.id_usuario, {
        tipo: aprobar ? "solicitud_expositor_aprobada" : "solicitud_expositor_rechazada",
        titulo: aprobar ? "Tu solicitud de stand fue aprobada" : "Tu solicitud de stand no fue aprobada",
        mensaje: aprobar
            ? `Participarás como expositor en ${solicitud.evento.titulo}. Los detalles los coordinaremos contigo en privado.`
            : `No pudimos aprobar tu solicitud para ${solicitud.evento.titulo}. Motivo: ${motivo}`,
        enlace: "/eventos/solicitudes",
    });

    return { message: aprobar ? "Solicitud aprobada" : "Solicitud rechazada", estado: aprobar ? "aprobada" : "rechazada" };
};

export const cancelarSolicitudExpositorService = async (id, id_usuario) => {
    const id_solicitud = idValido(id);
    const solicitud =
        id_solicitud && (await solicitudRepository.findOne({ where: { id_solicitud }, relations: ["usuario"] }));
    if (!solicitud || solicitud.usuario.id_usuario !== parseInt(id_usuario)) {
        throw { status: 404, message: "Solicitud no encontrada." };
    }
    if (solicitud.estado !== "pendiente") throw { status: 409, message: "Solo puedes cancelar solicitudes pendientes." };

    await solicitudRepository.update(id_solicitud, { estado: "cancelada" });
    return { message: "Solicitud cancelada" };
};