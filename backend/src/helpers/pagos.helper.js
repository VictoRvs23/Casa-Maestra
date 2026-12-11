"use strict";

export const DIAS_HABILITADO = 10;
export const DIAS_RECORDATORIO = 3;

const pad = (n) => String(n).padStart(2, "0");

const partes = (fecha) => {
    const [anio, mes, dia] = String(fecha).slice(0, 10).split("-").map(Number);
    return { anio, mes, dia };
};

const ultimoDiaDelMes = (anio, mes) => new Date(Date.UTC(anio, mes, 0)).getUTCDate();

export const sumarDias = (fecha, dias) => {
    const { anio, mes, dia } = partes(fecha);
    const d = new Date(Date.UTC(anio, mes - 1, dia + dias));
    return d.toISOString().slice(0, 10);
};

export const diasEntre = (desde, hasta) => {
    const a = partes(desde);
    const b = partes(hasta);
    return Math.round((Date.UTC(b.anio, b.mes - 1, b.dia) - Date.UTC(a.anio, a.mes - 1, a.dia)) / 86400000);
};

export const venceEn = (anio, mes, dia) => {
    const mesNormal = ((mes - 1) % 12) + 1;
    const anioNormal = anio + Math.floor((mes - 1) / 12);
    return `${anioNormal}-${pad(mesNormal)}-${pad(Math.min(dia, ultimoDiaDelMes(anioNormal, mesNormal)))}`;
};

export const primerVencimiento = (fecha_inicio, dia_vencimiento) => {
    const { anio, mes } = partes(fecha_inicio);
    const candidato = venceEn(anio, mes, dia_vencimiento);
    return candidato >= String(fecha_inicio).slice(0, 10) ? candidato : venceEn(anio, mes + 1, dia_vencimiento);
};

export const siguienteVencimiento = (vence, dia_vencimiento) => {
    const { anio, mes } = partes(vence);
    return venceEn(anio, mes + 1, dia_vencimiento);
};

export const periodoDe = (vence) => `${String(vence).slice(0, 7)}-01`;

const MESES = [
    "enero", "febrero", "marzo", "abril", "mayo", "junio",
    "julio", "agosto", "septiembre", "octubre", "noviembre", "diciembre",
];

export const nombreDelPeriodo = (periodo) => {
    const { anio, mes } = partes(periodo);
    return `${MESES[mes - 1].charAt(0).toUpperCase()}${MESES[mes - 1].slice(1)} ${anio}`;
};

export const fechaLarga = (fecha) => {
    const { anio, mes, dia } = partes(fecha);
    return `${dia} de ${MESES[mes - 1]} de ${anio}`;
};

export const numeroDeComprobante = (id_pago) => `CM-${String(id_pago).padStart(6, "0")}`;

const aMs = (texto) => {
    const [f, h] = String(texto).split(" ");
    const [y, m, d] = f.split("-").map(Number);
    const [hh, mm] = h.split(":").map(Number);
    return Date.UTC(y, m - 1, d, hh, mm);
};

export const sumarMinutosLocal = (texto, minutos) => {
    const iso = new Date(aMs(texto) + minutos * 60000).toISOString();
    return `${iso.slice(0, 10)} ${iso.slice(11, 16)}`;
};

export const minutosEntreLocal = (desde, hasta) => Math.round((aMs(hasta) - aMs(desde)) / 60000);

export const limiteMasTemprano = (a, b) => (a <= b ? a : b);
export const limiteMasTardio = (a, b) => (a >= b ? a : b);

export const textoDeLimite = (limite) => {
    const [f, h] = String(limite).split(" ");
    return `${fechaLarga(f)} a las ${h}`;
};