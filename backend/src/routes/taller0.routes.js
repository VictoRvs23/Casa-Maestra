"use strict";
import { Router } from "express";
import { getTaller0, getDisponibilidad, crearReserva } from "../controllers/reserva.controller.js";
import { verifyToken } from "../middleware/auth.middleware.js";

const router = Router();

router.get("/", getTaller0);
router.get("/disponibilidad", getDisponibilidad);

router.post("/reservas", verifyToken, crearReserva);

export default router;