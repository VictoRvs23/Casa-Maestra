"use strict";

const URL_INTEGRACION = "https://webpay3gint.transbank.cl";
const URL_PRODUCCION = "https://webpay3g.transbank.cl";
const RUTA = "/rswebpaytransaction/api/webpay/v1.2/transactions";

const CODIGO_PRUEBAS = "597055555532";
const LLAVE_PRUEBAS = "579B532A7440BB0C9079DED94D31EA1615BACEB56610332264630D42D0A36B1C";

export const webpayEnPruebas = () => (process.env.WEBPAY_ENTORNO || "integracion") !== "produccion";

const configuracion = () => {
    if (webpayEnPruebas()) return { base: URL_INTEGRACION, codigo: CODIGO_PRUEBAS, llave: LLAVE_PRUEBAS };

    const codigo = process.env.WEBPAY_CODIGO_COMERCIO;
    const llave = process.env.WEBPAY_LLAVE_SECRETA;
    if (!codigo || !llave) {
        throw { status: 503, message: "El pago con tarjeta aún no está disponible." };
    }
    return { base: URL_PRODUCCION, codigo, llave };
};

const llamar = async (metodo, ruta, cuerpo) => {
    const { base, codigo, llave } = configuracion();
    const respuesta = await fetch(`${base}${RUTA}${ruta}`, {
        method: metodo,
        headers: {
            "Tbk-Api-Key-Id": codigo,
            "Tbk-Api-Key-Secret": llave,
            "Content-Type": "application/json",
        },
        body: cuerpo ? JSON.stringify(cuerpo) : undefined,
        signal: AbortSignal.timeout(20000),
    });
    const texto = await respuesta.text();
    let datos = null;
    try {
        datos = texto ? JSON.parse(texto) : null;
    } catch {
        datos = null;
    }
    if (!respuesta.ok) {
        throw new Error(`Webpay respondió ${respuesta.status}${datos?.error_message ? `: ${datos.error_message}` : ""}`);
    }
    return datos;
};

export const crearTransaccionWebpay = async ({ orden, sesion, monto, retorno }) => {
    try {
        return await llamar("POST", "", { buy_order: orden, session_id: sesion, amount: monto, return_url: retorno });
    } catch (error) {
        if (error.status) throw error;
        console.error("No se pudo crear la transacción en Webpay:", error.message);
        throw { status: 502, message: "No pudimos conectar con Webpay. Intenta de nuevo en un momento." };
    }
};

export const confirmarTransaccionWebpay = async (token) => await llamar("PUT", `/${encodeURIComponent(token)}`);

export const anularTransaccionWebpay = async (token, monto) =>
    await llamar("POST", `/${encodeURIComponent(token)}/refunds`, { amount: monto });