"use strict";
import express, { Router } from "express";
import {
    asignarTaller,
    getAsignaciones,
    getMisPagos,
    getOpcionesAsignacion,
    getPagos,
    getResumen,
    iniciarWebpay,
    verInforme,
    modificarAsignacion,
    retornoWebpay,
    revisarPago,
    subirComprobante,
    terminarAsignacion,
    verBoleta,
    verComprobante,
} from "../controllers/pago.controller.js";
import { verifyToken } from "../middleware/auth.middleware.js";
import { authorizeRoles } from "../middleware/authorization.middleware.js";
import { subirComprobante as recibirArchivo } from "../upload/comprobante.upload.js";

const router = Router();

const soloStaff = authorizeRoles("Fundador/a", "Admin");

router.get("/mios", verifyToken, getMisPagos);

router.get("/asignaciones", verifyToken, soloStaff, getAsignaciones);
router.post("/asignaciones", verifyToken, soloStaff, asignarTaller);
router.patch("/asignaciones/:id_asignacion", verifyToken, soloStaff, modificarAsignacion);
router.delete("/asignaciones/:id_asignacion", verifyToken, soloStaff, terminarAsignacion);
router.get("/opciones-asignacion", verifyToken, soloStaff, getOpcionesAsignacion);

router.get("/resumen", verifyToken, soloStaff, getResumen);
router.get("/informe", verifyToken, soloStaff, verInforme);
router.get("/", verifyToken, soloStaff, getPagos);

router.all("/webpay/retorno", express.urlencoded({ extended: false }), retornoWebpay);

router.post("/:id_pago/webpay", verifyToken, iniciarWebpay);
router.post("/:id_pago/comprobante", verifyToken, recibirArchivo, subirComprobante);
router.get("/:id_pago/archivo", verifyToken, verComprobante);
router.get("/:id_pago/boleta", verifyToken, verBoleta);
router.patch("/:id_pago/revision", verifyToken, soloStaff, revisarPago);

export default router;