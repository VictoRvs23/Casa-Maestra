import nodemailer from "nodemailer";
import { EMAIL_USER, EMAIL_PASS, EMAIL_HOST, EMAIL_PORT, EMAIL_FROM } from "../config/configEnv.js";

let transporter = null;
let avisado = false;

export const correoActivo = () => {
    if (process.env.NODE_ENV === "test") return false;
    if (EMAIL_USER && EMAIL_PASS) return true;
    if (!avisado) {
        avisado = true;
        console.warn("Correo desactivado: faltan EMAIL_USER y/o EMAIL_PASS en el .env");
    }
    return false;
};

const getTransporter = () => {
    if (!transporter) {
        transporter = nodemailer.createTransport({
            host: EMAIL_HOST,
            port: EMAIL_PORT,
            secure: EMAIL_PORT === 465,
            auth: { user: EMAIL_USER, pass: EMAIL_PASS },
        });
    }
    return transporter;
};

export const enviarCorreo = async ({ para, asunto, html, texto, adjuntos }) => {
    if (!correoActivo()) return false;
    try {
        await getTransporter().sendMail({ from: EMAIL_FROM, to: para, subject: asunto, html, text: texto, attachments: adjuntos });
        return true;
    } catch (error) {
        console.error("No se pudo enviar el correo:", error.message);
        return false;
    }
};

const esc = (v) =>
    String(v ?? "")
        .replace(/&/g, "&amp;")
        .replace(/</g, "&lt;")
        .replace(/>/g, "&gt;")
        .replace(/"/g, "&quot;");

const marco = ({ titulo, cuerpoHtml, boton }) => `<!doctype html>
<html lang="es"><body style="margin:0;padding:24px;background:#f4ede4;font-family:Arial,Helvetica,sans-serif;color:#3b2a1d;">
  <table role="presentation" width="100%" cellpadding="0" cellspacing="0"><tr><td align="center">
    <table role="presentation" width="560" cellpadding="0" cellspacing="0" style="max-width:560px;background:#fffaf3;border:1px solid #e2d3bf;border-radius:10px;">
      <tr><td style="padding:20px 28px;border-bottom:2px dashed #e2d3bf;font-size:20px;font-weight:bold;color:#6b4a2f;">Casa Maestra</td></tr>
      <tr><td style="padding:28px;">
        <h1 style="margin:0 0 14px;font-size:21px;color:#6b4a2f;">${esc(titulo)}</h1>
        ${cuerpoHtml}
        ${boton ? `<p style="margin:26px 0 8px;"><a href="${esc(boton.url)}" style="background:#6b4a2f;color:#fff;text-decoration:none;padding:12px 22px;border-radius:6px;font-weight:bold;display:inline-block;">${esc(boton.texto)}</a></p>
        <p style="margin:12px 0 0;font-size:12px;color:#8a7360;">Si el botón no funciona, copia este enlace en tu navegador:<br>${esc(boton.url)}</p>` : ""}
      </td></tr>
      <tr><td style="padding:16px 28px;font-size:12px;color:#8a7360;border-top:1px solid #e2d3bf;">Recibes este correo porque tienes una cuenta en Casa Maestra.</td></tr>
    </table>
  </td></tr></table>
</body></html>`;

export const plantillaNotificacion = ({ nombre, titulo, mensaje, url }) => ({
    html: marco({
        titulo,
        cuerpoHtml: `<p style="margin:0 0 8px;font-size:15px;line-height:1.5;">Hola ${esc(nombre)},</p>
        <p style="margin:0;font-size:15px;line-height:1.5;">${esc(mensaje)}</p>`,
        boton: url ? { texto: "Abrir en Casa Maestra", url } : null,
    }),
    texto: `Hola ${nombre},\n\n${titulo}\n${mensaje}\n${url ? `\n${url}\n` : ""}\nCasa Maestra`,
});

export const plantillaComprobante = ({ nombre, numero, concepto, monto, url }) => ({
    html: marco({
        titulo: "Recibimos tu pago",
        cuerpoHtml: `<p style="margin:0 0 8px;font-size:15px;line-height:1.5;">Hola ${esc(nombre)},</p>
        <p style="margin:0 0 14px;font-size:15px;line-height:1.5;">Confirmamos tu pago. Adjuntamos tu comprobante en PDF.</p>
        <table role="presentation" cellpadding="0" cellspacing="0" style="font-size:14px;line-height:1.6;">
          <tr><td style="padding-right:16px;color:#8a7360;">N° de comprobante</td><td><strong>${esc(numero)}</strong></td></tr>
          <tr><td style="padding-right:16px;color:#8a7360;">Concepto</td><td><strong>${esc(concepto)}</strong></td></tr>
          <tr><td style="padding-right:16px;color:#8a7360;">Monto</td><td><strong>${esc(monto)}</strong></td></tr>
        </table>
        <p style="margin:14px 0 0;font-size:13px;color:#8a7360;">Este documento es un comprobante interno de pago y no reemplaza a una boleta o factura tributaria.</p>`,
        boton: url ? { texto: "Ver mis pagos", url } : null,
    }),
    texto: `Hola ${nombre},\n\nConfirmamos tu pago.\nN° de comprobante: ${numero}\nConcepto: ${concepto}\nMonto: ${monto}\n\nTu comprobante va adjunto en PDF.\n${url ? `\n${url}\n` : ""}\nCasa Maestra`,
});

export const plantillaRecuperacion = ({ nombre, url, minutos }) => ({
    html: marco({
        titulo: "Restablece tu contraseña",
        cuerpoHtml: `<p style="margin:0 0 8px;font-size:15px;line-height:1.5;">Hola ${esc(nombre)},</p>
        <p style="margin:0;font-size:15px;line-height:1.5;">Recibimos una solicitud para cambiar la contraseña de tu cuenta. El enlace sirve una sola vez y vence en ${minutos} minutos.</p>
        <p style="margin:14px 0 0;font-size:13px;color:#8a7360;">Si no fuiste tú, ignora este correo: tu contraseña no cambiará.</p>`,
        boton: { texto: "Crear nueva contraseña", url },
    }),
    texto: `Hola ${nombre},\n\nPara crear una nueva contraseña entra a este enlace (sirve una vez y vence en ${minutos} minutos):\n${url}\n\nSi no fuiste tú, ignora este correo.\n\nCasa Maestra`,
});

export const plantillaEvento = ({ nombre, etiqueta, titulo, intro, datos, conImagen, url }) => ({
    html: `<!doctype html>
<html lang="es"><body style="margin:0;padding:24px;background:#f4ede4;font-family:Arial,Helvetica,sans-serif;color:#3b2a1d;">
  <table role="presentation" width="100%" cellpadding="0" cellspacing="0"><tr><td align="center">
    <table role="presentation" width="560" cellpadding="0" cellspacing="0" style="max-width:560px;background:#fffaf3;border:1px solid #e2d3bf;border-radius:10px;overflow:hidden;">
      ${conImagen
        ? `<tr><td style="padding:0;line-height:0;"><img src="cid:afiche-evento" alt="${esc(titulo)}" width="560" style="display:block;width:100%;max-width:560px;height:auto;border:0;"></td></tr>`
        : `<tr><td style="padding:20px 28px;border-bottom:2px dashed #e2d3bf;font-size:20px;font-weight:bold;color:#6b4a2f;">Casa Maestra</td></tr>`}
      <tr><td style="padding:28px;">
        <p style="margin:0 0 6px;font-size:12px;font-weight:bold;letter-spacing:1.5px;text-transform:uppercase;color:#8a7360;">${esc(etiqueta)}</p>
        <h1 style="margin:0 0 16px;font-size:24px;color:#6b4a2f;">${esc(titulo)}</h1>
        <p style="margin:0 0 8px;font-size:15px;line-height:1.5;">Hola ${esc(nombre)},</p>
        <p style="margin:0 0 14px;font-size:15px;line-height:1.5;">${esc(intro)}</p>
        <table role="presentation" cellpadding="0" cellspacing="0" style="font-size:14px;line-height:1.7;">
          ${datos.map(([k, v]) => `<tr><td style="padding-right:16px;color:#8a7360;vertical-align:top;">${esc(k)}</td><td><strong>${esc(v)}</strong></td></tr>`).join("")}
        </table>
        ${url ? `<p style="margin:26px 0 8px;"><a href="${esc(url)}" style="background:#6b4a2f;color:#fff;text-decoration:none;padding:12px 22px;border-radius:6px;font-weight:bold;display:inline-block;">Ver el evento</a></p>
        <p style="margin:12px 0 0;font-size:12px;color:#8a7360;">Si el botón no funciona, copia este enlace en tu navegador:<br>${esc(url)}</p>` : ""}
      </td></tr>
      <tr><td style="padding:16px 28px;font-size:12px;color:#8a7360;border-top:1px solid #e2d3bf;">Casa Maestra · Recibes este correo porque tienes una cuenta en el sitio.</td></tr>
    </table>
  </td></tr></table>
</body></html>`,
    texto: `Hola ${nombre},\n\n${etiqueta}: ${titulo}\n${intro}\n\n${datos.map(([k, v]) => `${k}: ${v}`).join("\n")}\n${url ? `\n${url}\n` : ""}\nCasa Maestra`,
});