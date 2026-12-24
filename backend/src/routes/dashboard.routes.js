"use strict";
import { Router } from "express";
import { verifyToken, authorizeRoles } from "../middleware/auth.middleware.js";
import { getResumen, getActividad, exportarActividad } from "../controllers/dashboard.controller.js";

const router = Router();

router.use(verifyToken, authorizeRoles("Admin", "Fundador/a"));

router.get("/resumen", getResumen);
router.get("/actividad", getActividad);
router.get("/actividad/exportar", exportarActividad);

export default router;