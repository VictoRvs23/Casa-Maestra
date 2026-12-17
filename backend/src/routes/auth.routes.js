"use strict";
import { Router } from "express";
import { login, registro, sesion, olvideClave, restablecerClave } from "../controllers/auth.controller.js";
import {
    LoginValidation,
    RegistroValidation,
    OlvideClaveValidation,
    RestablecerClaveValidation,
} from "../validations/usuario.validation.js";
import { validateBody } from "../middleware/validateBody.js";
import { verifyToken } from "../middleware/auth.middleware.js";
import { limitarPeticiones } from "../middleware/limite.middleware.js";

const router = Router();

const limiteRecuperacion = limitarPeticiones({
    max: 5,
    ventanaMs: 15 * 60 * 1000,
    mensaje: "Hiciste muchas solicitudes. Espera unos minutos e inténtalo de nuevo.",
});

router.post("/registro",validateBody(RegistroValidation), registro);
router.get("/sesion", verifyToken, sesion);
router.post("/login", validateBody(LoginValidation), login);
router.post("/olvide-clave", limiteRecuperacion, validateBody(OlvideClaveValidation), olvideClave);
router.post("/restablecer-clave", limiteRecuperacion, validateBody(RestablecerClaveValidation), restablecerClave);

export default router;