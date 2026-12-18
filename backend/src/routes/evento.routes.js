"use strict";
import { Router } from "express";
import {
    getEventos,
    getEvento,
    crearEvento,
    actualizarEvento,
    eliminarEvento,
    getGaleria,
    agregarFotoGaleria,
    eliminarFotoGaleria,
    crearSolicitudExpositor,
    getMisSolicitudesExpositor,
    getSolicitudesExpositor,
    resolverSolicitudExpositor,
    cancelarSolicitudExpositor,
} from "../controllers/evento.controller.js";
import { verifyToken } from "../middleware/auth.middleware.js";
import { authorizeRoles } from "../middleware/authorization.middleware.js";
import { handleMulterError } from "../middleware/multerError.middleware.js";
import { uploadImagenEvento } from "../upload/evento.upload.js";

const router = Router();
const soloStaff = authorizeRoles("Fundador/a", "Admin");

router.get("/", getEventos);

router.post("/solicitudes", verifyToken, crearSolicitudExpositor);
router.get("/solicitudes/mias", verifyToken, getMisSolicitudesExpositor);
router.get("/solicitudes", verifyToken, soloStaff, getSolicitudesExpositor);
router.put("/solicitudes/:id_solicitud", verifyToken, soloStaff, resolverSolicitudExpositor);
router.delete("/solicitudes/:id_solicitud", verifyToken, cancelarSolicitudExpositor);

router.get("/:id_evento", getEvento);
router.post("/", verifyToken, soloStaff, uploadImagenEvento.single("imagen"), handleMulterError, crearEvento);
router.put("/:id_evento", verifyToken, soloStaff, uploadImagenEvento.single("imagen"), handleMulterError, actualizarEvento);
router.delete("/:id_evento", verifyToken, soloStaff, eliminarEvento);

router.get("/:id_evento/imagenes", verifyToken, soloStaff, getGaleria);
router.post("/:id_evento/imagenes", verifyToken, soloStaff, uploadImagenEvento.single("imagen"), handleMulterError, agregarFotoGaleria);
router.delete("/:id_evento/imagenes/:id_imagen", verifyToken, soloStaff, eliminarFotoGaleria);

export default router;