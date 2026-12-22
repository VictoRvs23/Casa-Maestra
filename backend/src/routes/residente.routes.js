"use strict";
import { Router } from "express";
import {
    getResidentes,
    getResidente,
    updateResidente,
    deleteResidente,
    getMiTarjeta,
    subirImagenTarjeta,
    quitarImagenTarjeta,
} from "../controllers/residente.controller.js";
import { verifyToken, identificarSiHay } from "../middleware/auth.middleware.js";
import { authorizeRoles } from "../middleware/authorization.middleware.js";
import { esResidente } from "../middleware/residente.middleware.js";
import { validateBody } from "../middleware/validateBody.js";
import { uploadImagenResidente } from "../upload/residente.upload.js";
import { handleMulterError } from "../middleware/multerError.middleware.js";
import { ActualizarResidenteValidation } from "../validations/residente.validation.js";

const router = Router();

const puedeGestionarResidentes = authorizeRoles("Fundador/a", "Admin");

router.get("/", identificarSiHay, getResidentes);

router.get("/mi-tarjeta", verifyToken, esResidente, getMiTarjeta);
router.put(
    "/mi-tarjeta/imagen", verifyToken, esResidente, uploadImagenResidente.single("imagen"), handleMulterError, subirImagenTarjeta
);
router.delete("/mi-tarjeta/imagen", verifyToken, esResidente, quitarImagenTarjeta);

router.get("/:id_residente", identificarSiHay, getResidente);

router.put(
    "/:id_residente", verifyToken, puedeGestionarResidentes, validateBody(ActualizarResidenteValidation), updateResidente
);
router.delete("/:id_residente", verifyToken, puedeGestionarResidentes, deleteResidente);

export default router;