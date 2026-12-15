"use strict";
import { Router } from "express";
import {
    getTaller,
    getTalleres,
    createTaller,
    updateTaller,
    deleteTaller,
    getImagenes,
    agregarImagen,
    eliminarImagen,
} from "../controllers/taller.controller.js";
import { verifyToken } from "../middleware/auth.middleware.js";
import { authorizeRoles } from "../middleware/authorization.middleware.js";
import { uploadImagenTaller } from "../upload/taller.upload.js";
import { validateBody } from "../middleware/validateBody.js";
import { CrearTallerValidation, ActualizarTallerValidation } from "../validations/taller.validation.js";
import { handleMulterError } from "../middleware/multerError.middleware.js";
import agendaRoutes from "./agenda.routes.js";

const router = Router();

const GestionTalleres = authorizeRoles("Fundador/a", "Admin");

router.get("/", getTalleres);
router.get("/:id_taller", getTaller);
router.get("/:id_taller/imagenes", getImagenes);

router.post("/", verifyToken, GestionTalleres, uploadImagenTaller.single("imagen"),handleMulterError, validateBody(CrearTallerValidation), createTaller);
router.put("/:id_taller", verifyToken, GestionTalleres, uploadImagenTaller.single("imagen"), handleMulterError, validateBody(ActualizarTallerValidation), updateTaller);
router.delete("/:id_taller", verifyToken, GestionTalleres, deleteTaller);

router.post("/:id_taller/imagenes", verifyToken, GestionTalleres, uploadImagenTaller.single("imagen"), handleMulterError, agregarImagen);
router.delete("/:id_taller/imagenes/:id_imagen", verifyToken, GestionTalleres, eliminarImagen);

router.use("/:id_taller/agenda", agendaRoutes);

export default router;