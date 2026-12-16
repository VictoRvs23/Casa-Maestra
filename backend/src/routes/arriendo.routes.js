"use strict";
import { Router } from "express";
import {
    cancelarArriendo,
    crearArriendo,
    getArriendos,
    getDisponibilidadArriendos,
    getMisArriendos,
} from "../controllers/arriendo.controller.js";
import {
    cancelarSolicitud,
    crearSolicitud,
    getMisSolicitudes,
    getSolicitudes,
    resolverSolicitud,
} from "../controllers/solicitudArriendo.controller.js";
import { verifyToken } from "../middleware/auth.middleware.js";
import { authorizeRoles } from "../middleware/authorization.middleware.js";

const router = Router();

const GestionArriendos = authorizeRoles("Fundador/a", "Admin");

router.get("/disponibilidad", getDisponibilidadArriendos);

router.get("/", verifyToken, GestionArriendos, getArriendos);
router.get("/mios", verifyToken, getMisArriendos);

router.post("/solicitudes", verifyToken, crearSolicitud);
router.get("/solicitudes", verifyToken, GestionArriendos, getSolicitudes);
router.get("/solicitudes/mias", verifyToken, getMisSolicitudes);
router.put("/solicitudes/:id_solicitud", verifyToken, GestionArriendos, resolverSolicitud);
router.delete("/solicitudes/:id_solicitud", verifyToken, cancelarSolicitud);

router.post("/", verifyToken, GestionArriendos, crearArriendo);
router.delete("/:id_arriendo", verifyToken, cancelarArriendo);

export default router;