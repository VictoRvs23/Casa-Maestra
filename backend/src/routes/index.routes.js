"use strict";
import { Router } from "express";
import usuarioRoutes from "./usuario.routes.js";
import tallerRoutes from "./taller.routes.js";
import residenteRoutes from "./residente.routes.js";
import authRoutes from "./auth.routes.js"
import rubroRoutes from "./rubro.routes.js";
import preguntaFrecuenteRoutes from "./preguntaFrecuente.routes.js";
import ticketRoutes from "./ticket.routes.js";
import miPaginaRoutes from "./miPagina.routes.js";
import paginaRoutes from "./pagina.routes.js";
import reservaRoutes from "./reserva.routes.js";
import taller0Routes from "./taller0.routes.js";
import arriendoRoutes from "./arriendo.routes.js";
import seguimientoRoutes from "./seguimiento.routes.js";
import notificacionRoutes from "./notificacion.routes.js";
import switchModuloRoutes from "./switchModulo.routes.js";
import agendaResidenteRoutes from "./agendaResidente.routes.js";
import pagoRoutes from "./pago.routes.js";
import eventoRoutes from "./evento.routes.js";
import dashboardRoutes from "./dashboard.routes.js";
import { bloquearSiTalleresDeshabilitado, bloquearNuevosArriendos } from "../middleware/moduloTalleres.middleware.js";

const router = Router();

router.use("/usuarios", usuarioRoutes);
router.use("/auth", authRoutes);
router.use("/talleres", bloquearSiTalleresDeshabilitado, tallerRoutes);
router.use("/residentes", residenteRoutes);
router.use("/rubros", rubroRoutes);
router.use("/preguntas-frecuentes", preguntaFrecuenteRoutes);
router.use("/tickets", ticketRoutes);
router.use("/mi-pagina", miPaginaRoutes);
router.use("/paginas", paginaRoutes);
router.use("/reservas", reservaRoutes);
router.use("/taller0", taller0Routes);
router.use("/arriendos", bloquearNuevosArriendos, arriendoRoutes);
router.use("/seguidos", seguimientoRoutes);
router.use("/notificaciones", notificacionRoutes);
router.use("/switch-modulos", switchModuloRoutes);
router.use("/agenda-residente", agendaResidenteRoutes);
router.use("/pagos", pagoRoutes);
router.use("/eventos", eventoRoutes);
router.use("/dashboard", dashboardRoutes);

export default router;