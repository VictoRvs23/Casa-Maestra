"use strict";
import { DataSource } from "typeorm";
import { DATABASE, DB_USERNAME, HOST, DB_PASSWORD, DB_PORT } from "./configEnv.js";
import UsuarioEntity from "../entities/usuario.entity.js"
import TallerEntity from "../entities/taller.entity.js";
import AgendaEntity from "../entities/agenda.entity.js";
import ResidenteEntity from "../entities/residente.entity.js";
import RubroEntity from "../entities/rubro.entity.js";
import PreguntaFrecuenteEntity from "../entities/preguntaFrecuente.entity.js";
import TicketEntity from "../entities/ticket.entity.js";
import PaginaResidenteEntity from "../entities/paginaResidente.entity.js";
import ReservasEntity from "../entities/reserva.entity.js";
import ArriendoEntity from "../entities/arriendo.entity.js";
import SeguimientoEntity from "../entities/seguimiento.entity.js";
import NotificacionEntity from "../entities/notificacion.entity.js";
import SwitchModuloEntity from "../entities/switchModulo.entity.js";
import HorarioResidenteEntity from "../entities/horarioResidente.entity.js";
import ServicioResidenteEntity from "../entities/servicioResidente.entity.js";
import CitaResidenteEntity from "../entities/citaResidente.entity.js";
import AsignacionTallerEntity from "../entities/asignacionTaller.entity.js";
import TallerImagenEntity from "../entities/tallerImagen.entity.js";
import PagoEntity from "../entities/pago.entity.js";
import SolicitudArriendoEntity from "../entities/solicitudArriendo.entity.js";
import EventoEntity from "../entities/evento.entity.js";
import EventoImagenEntity from "../entities/eventoImagen.entity.js";
import SolicitudExpositorEntity from "../entities/solicitudExpositor.entity.js";
import RegistroActividadEntity from "../entities/registroActividad.entity.js";
import { createUsuarios, createTalleres} from "./InitDb.js";
import { createTaller0 } from "./InitTaller0.js";

export const AppDataSource = new DataSource({
  type: "postgres",
  host: `${HOST}`,
  port: `${DB_PORT}`,
  username: `${DB_USERNAME}`,
  password: `${DB_PASSWORD}`,
  database: `${DATABASE}`,
  entities: [
    UsuarioEntity,
    TallerEntity,
    AgendaEntity,
    ResidenteEntity,
    RubroEntity,
    PreguntaFrecuenteEntity,
    TicketEntity,
    PaginaResidenteEntity,
    ReservasEntity,
    AgendaEntity,
    ArriendoEntity,
    SeguimientoEntity,
    NotificacionEntity,
    SwitchModuloEntity,
    HorarioResidenteEntity,
    ServicioResidenteEntity,
    CitaResidenteEntity,
    AsignacionTallerEntity,
    PagoEntity,
    TallerImagenEntity,
    SolicitudArriendoEntity,
    EventoEntity,
    EventoImagenEntity,
    SolicitudExpositorEntity,
    RegistroActividadEntity
  ],
  synchronize: true,
  logging: false,
  dropSchema: false,
});

export async function connectDB() {
  try {
    await AppDataSource.initialize();
    console.log("=> Conexión a BD exitosa <=");

    await createUsuarios();
    await createTalleres();
    await createTaller0();
    
  } catch (error) {
    console.error("=> Error al conectar a BD:", error);
    throw error;
  }
}