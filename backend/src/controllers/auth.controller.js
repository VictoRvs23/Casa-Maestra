"use strict";
import * as authService from "../services/auth.services.js";
import { registrarActividad } from "../services/actividad.services.js";

export async function login(req, res) {
  try {
    const { token, usuario } = await authService.loginService(req.body);
    res.status(200).json({ message: "Inicio de sesión exitoso", token, usuario});

  } catch (error) {

    if ([401, 403, 404].includes(error.status)) {
      const correo = String(req.body?.email ?? "").slice(0, 100);
      registrarActividad({
        tipo: "seguridad",
        descripcion: error.status === 403
          ? `Intento de ingreso a una cuenta desactivada (${correo})`
          : `Intento fallido de ingreso con el correo ${correo}`,
        req,
      });
    }

    if (error.status) return res.status(error.status).json({ message: error.message });
    console.error("Error en el login:", error);

    const status = error.status || 500;
    res.status(status).json({ message: error.message || "Error en el servidor" });
  }
}

export async function sesion(req, res) {
  try {
    const { token, usuario } = await authService.renovarSesionService(req.usuario.id_usuario);
    res.status(200).json({ token, usuario });
  } catch (error) {
    if (error.status) return res.status(error.status).json({ message: error.message });
    console.error("Error al renovar la sesión:", error);
    res.status(500).json({ message: "Error en el servidor" });
  }
}

export async function registro(req, res) {
  try {
    const { token, usuario } = await authService.registroService(req.body);
    registrarActividad({ tipo: "cuentas", descripcion: "Se registró como cliente", req, actor: usuario });
    res.status(200).json({ message: "Registro exitoso", token, usuario});

  } catch (error) {

    if (error.status) return res.status(error.status).json({ message: error.message });

    if ((error.code || error.driverError?.code) === "23505") {
      return res.status(409).json({ message: "El correo, el nombre de usuario o el teléfono ya está en uso." });
    }
    console.error("Error en el registro:", error);

    const status = error.status || 500;
    res.status(status).json({ message: error.message || "Error en el servidor" });
  }
}

export async function olvideClave(req, res) {
  try {
    await authService.solicitarRecuperacionService(req.body);
  } catch (error) {
    console.error("Error en olvideClave:", error);
  }
  res.status(200).json({
    message: "Si el correo está registrado, te enviamos un enlace para crear una nueva contraseña.",
  });
}

export async function restablecerClave(req, res) {
  try {
    await authService.restablecerClaveService(req.body);
    res.status(200).json({ message: "Contraseña actualizada. Ya puedes iniciar sesión." });
  } catch (error) {
    if (error.status) return res.status(error.status).json({ message: error.message });
    console.error("Error en restablecerClave:", error);
    res.status(500).json({ message: "Error en el servidor" });
  }
}