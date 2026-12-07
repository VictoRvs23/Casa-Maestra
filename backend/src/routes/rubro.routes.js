"use strict";
import { Router } from "express";
import {
    getRubros,
    getRubro,
    getArtistasDisponibles,
    createRubro,
    updateRubro,
    deleteRubro,
} from "../controllers/rubro.controller.js";
import { verifyToken } from "../middleware/auth.middleware.js";
import { authorizeRoles } from "../middleware/authorization.middleware.js";
import { uploadImagenRubro } from "../upload/rubro.upload.js";
import { handleMulterError } from "../middleware/multerError.middleware.js";
import { validateBody } from "../middleware/validateBody.js";
import { CrearRubroValidation, ActualizarRubroValidation } from "../validations/rubro.validation.js";

const router = Router();

const puedeGestionarRubros = authorizeRoles("Fundador/a", "Admin");

router.get("/", getRubros);

router.get("/artistas-disponibles", verifyToken, puedeGestionarRubros, getArtistasDisponibles);

router.get("/:id_rubro", getRubro);

router.post(
    "/",
    verifyToken,
    puedeGestionarRubros,
    uploadImagenRubro.single("imagen"),
    handleMulterError,
    validateBody(CrearRubroValidation),
    createRubro
);
router.put(
    "/:id_rubro",
    verifyToken,
    puedeGestionarRubros,
    uploadImagenRubro.single("imagen"),
    handleMulterError,
    validateBody(ActualizarRubroValidation),
    updateRubro
);
router.delete("/:id_rubro", verifyToken, puedeGestionarRubros, deleteRubro);

export default router;