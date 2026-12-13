import fs from "fs";
import path from "path";
import { fileURLToPath } from "url";
import PDFDocument from "pdfkit";

const METODOS = { transferencia: "Transferencia", credito: "Crédito", debito: "Débito" };
const ESTADOS = { pagado: "Pagado", pendiente: "Pendiente", vencido: "Vencido", por_revisar: "Por revisar", cancelado: "Cancelado" };
const COLOR_ESTADO = { pagado: "#2f6a53", pendiente: "#7a5a00", vencido: "#a33a2f", por_revisar: "#1f4d7a", cancelado: "#6b5a4a" };

const CAFE = "#845736";
const OSCURO = "#3b2a1a";
const SUAVE = "#6b5a4a";
const PAPEL = "#fbf7ee";
const BEIGE = "#efe3cc";
const LINEA = "#c9b28d";

const LOGO = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../assets/logo-comprobante.png");

const plata = (n) => `$${Number(n || 0).toLocaleString("es-CL")}`;
const fechaHora = (valor) =>
    valor
        ? new Date(valor).toLocaleString("es-CL", { timeZone: "America/Santiago", dateStyle: "short", timeStyle: "short" })
        : "—";

const onda = (doc, x1, x2, y) => {
    const paso = 14;
    doc.moveTo(x1, y);
    for (let x = x1; x < x2; x += paso) {
        doc.bezierCurveTo(x + paso / 3, y - 2.5, x + (2 * paso) / 3, y + 2.5, Math.min(x + paso, x2), y);
    }
    doc.lineWidth(1).strokeColor(CAFE).stroke();
};

export const enviarInformePdf = (res, d) => {
    const doc = new PDFDocument({
        size: "A4",
        layout: "landscape",
        margin: 0,
        bufferPages: true,
        info: { Title: `Informe de pagos ${d.mes_nombre}`, Author: "Casa Maestra" },
    });
    const W = doc.page.width;
    const H = doc.page.height;
    const M = 48;
    const ancho = W - M * 2;
    const hayLogo = fs.existsSync(LOGO);

    res.setHeader("Content-Type", "application/pdf");
    res.setHeader("Content-Disposition", `inline; filename="informe-pagos-${d.mes}.pdf"`);
    doc.pipe(res);

    const fondo = () => {
        doc.rect(0, 0, W, H).fill(PAPEL);
        doc.roundedRect(20, 20, W - 40, H - 40, 6).lineWidth(1.8).strokeColor(CAFE).stroke();
        doc.roundedRect(26, 26, W - 52, H - 52, 4).lineWidth(0.5).strokeColor(LINEA).stroke();
    };
    fondo();
    doc.on("pageAdded", fondo);

    const LIMITE_Y = H - 64;
    const nuevaPagina = () => {
        doc.addPage();
        return 52;
    };

    let y = 48;
    if (hayLogo) doc.image(LOGO, M, y, { fit: [44, 58] });
    const xTitulo = M + (hayLogo ? 58 : 0);
    doc.fillColor(CAFE).font("Times-Bold").fontSize(26).text("Casa Maestra", xTitulo, y + 6, { lineBreak: false });
    doc.fillColor(OSCURO).font("Times-Italic").fontSize(13).text("Informe mensual de pagos", xTitulo, y + 38, { lineBreak: false });

    doc.fillColor(CAFE).font("Times-Bold").fontSize(22).text(d.mes_nombre, W - M - 260, y + 4, { width: 260, align: "right", lineBreak: false });
    doc.fillColor(SUAVE).font("Helvetica").fontSize(8.5).text(`Emitido el ${fechaHora(new Date())}`, W - M - 260, y + 34, {
        width: 260,
        align: "right",
        lineBreak: false,
    });

    y += 72;
    onda(doc, M, W - M, y);

    {/* resumen */}
    y += 18;
    const r = d.resumen;
    const cajas = [
        ["TOTAL DEL MES", plata(r.total), `${r.cantidad} ${r.cantidad === 1 ? "pago" : "pagos"}`, OSCURO],
        ["PAGADO", plata(r.pagado), `Talleres ${plata(r.pagado_talleres)} · Taller 0 ${plata(r.pagado_taller0)}`, COLOR_ESTADO.pagado],
        ["PENDIENTE", plata(r.pendiente), "Aún sin pagar, dentro del plazo", COLOR_ESTADO.pendiente],
        ["VENCIDO", plata(r.vencido), "Pasó el plazo sin pagar", COLOR_ESTADO.vencido],
        ["POR REVISAR", String(r.por_revisar), r.por_revisar === 1 ? "comprobante" : "comprobantes", COLOR_ESTADO.por_revisar],
    ];
    const gap = 10;
    const cw = (ancho - gap * (cajas.length - 1)) / cajas.length;
    cajas.forEach(([titulo, valor, nota, color], i) => {
        const x = M + i * (cw + gap);
        doc.roundedRect(x, y, cw, 62, 5).fillAndStroke(BEIGE, CAFE);
        doc.fillColor(CAFE).font("Helvetica-Bold").fontSize(7).text(titulo, x + 10, y + 9, { width: cw - 20, characterSpacing: 1, lineBreak: false });
        doc.fillColor(color).font("Times-Bold").fontSize(19).text(valor, x + 10, y + 21, { width: cw - 20, lineBreak: false });
        doc.fillColor(SUAVE).font("Helvetica").fontSize(7).text(nota, x + 10, y + 46, { width: cw - 20, lineBreak: false });
    });
    y += 62 + 22;

    const tabla = (titulo, columnas, filas, totalTexto) => {
        if (y + 70 > LIMITE_Y) y = nuevaPagina();
        doc.fillColor(CAFE).font("Times-Bold").fontSize(15).text(titulo, M, y, { lineBreak: false });
        y += 24;

        const total = columnas.reduce((s, c) => s + c.ancho, 0);
        const xs = [];
        let acumulado = M;
        for (const c of columnas) {
            xs.push(acumulado);
            acumulado += (c.ancho / total) * ancho;
        }
        const anchos = columnas.map((c) => (c.ancho / total) * ancho);

        const cabecera = () => {
            doc.rect(M, y, ancho, 22).fill(BEIGE);
            columnas.forEach((c, i) => {
                doc.fillColor(CAFE).font("Helvetica-Bold").fontSize(8).text(c.titulo.toUpperCase(), xs[i] + 6, y + 7, {
                    width: anchos[i] - 12,
                    align: c.derecha ? "right" : "left",
                    characterSpacing: 0.6,
                    lineBreak: false,
                });
            });
            y += 22;
        };
        cabecera();

        if (filas.length === 0) {
            doc.fillColor(SUAVE).font("Helvetica-Oblique").fontSize(9.5).text("Sin pagos registrados este mes.", M + 6, y + 10, { lineBreak: false });
            y += 36;
            return;
        }

        for (const fila of filas) {
            doc.font("Helvetica").fontSize(9);
            const alto = Math.max(
                ...columnas.map((c, i) => doc.heightOfString(String(fila[c.campo] ?? "—"), { width: anchos[i] - 12 }))
            ) + 14;
            if (y + alto > LIMITE_Y) {
                y = nuevaPagina();
                cabecera();
            }
            columnas.forEach((c, i) => {
                const valor = String(fila[c.campo] ?? "—");
                const esEstado = c.campo === "estado";
                doc.fillColor(esEstado ? COLOR_ESTADO[fila.estado_clave] || OSCURO : OSCURO)
                    .font(esEstado ? "Helvetica-Bold" : "Helvetica")
                    .fontSize(9)
                    .text(valor, xs[i] + 6, y + 7, { width: anchos[i] - 12, align: c.derecha ? "right" : "left" });
            });
            y += alto;
            doc.moveTo(M, y).lineTo(W - M, y).dash(1.2, { space: 2.5 }).lineWidth(0.6).strokeColor(LINEA).stroke().undash();
        }

        if (y + 28 > LIMITE_Y) y = nuevaPagina();
        doc.fillColor(OSCURO).font("Helvetica-Bold").fontSize(9.5).text(totalTexto, M, y + 9, { width: ancho - 6, align: "right", lineBreak: false });
        y += 38;
    };

    const fmt = (p) => ({ ...p, monto: plata(p.monto), estado: ESTADOS[p.estado_clave] || p.estado_clave, metodo: METODOS[p.metodo] || "—", fecha_pago: fechaHora(p.fecha_pago) });

    tabla(
        "Pagos de talleres (mensualidades)",
        [
            { titulo: "Residente", campo: "persona", ancho: 18 },
            { titulo: "Taller", campo: "concepto", ancho: 11 },
            { titulo: "Periodo", campo: "periodo", ancho: 12 },
            { titulo: "Vence", campo: "vence", ancho: 18 },
            { titulo: "Monto", campo: "monto", ancho: 10, derecha: true },
            { titulo: "Estado", campo: "estado", ancho: 10 },
            { titulo: "Método", campo: "metodo", ancho: 11 },
            { titulo: "Fecha de pago", campo: "fecha_pago", ancho: 16 },
        ],
        d.talleres.map(fmt),
        `Pagado en talleres: ${plata(r.pagado_talleres)}   ·   Total del mes en talleres: ${plata(r.total_talleres)}`
    );

    tabla(
        "Reservas de Taller 0",
        [
            { titulo: "Cliente", campo: "persona", ancho: 20 },
            { titulo: "Reserva", campo: "reserva", ancho: 24 },
            { titulo: "Pago", campo: "etiqueta", ancho: 11 },
            { titulo: "Monto", campo: "monto", ancho: 11, derecha: true },
            { titulo: "Estado", campo: "estado", ancho: 11 },
            { titulo: "Método", campo: "metodo", ancho: 11 },
            { titulo: "Fecha de pago", campo: "fecha_pago", ancho: 16 },
        ],
        d.taller0.map(fmt),
        `Pagado en Taller 0: ${plata(r.pagado_taller0)}   ·   Total del mes en Taller 0: ${plata(r.total_taller0)}`
    );

    if (y + 30 <= LIMITE_Y) {
        doc.fillColor(SUAVE).font("Times-Italic").fontSize(8.5).text(
            "Los pagos cancelados se listan pero no suman en los totales. Este informe es un documento interno de Casa Maestra.",
            M,
            y,
            { width: ancho, align: "center" }
        );
    }

    const rango = doc.bufferedPageRange();
    for (let i = 0; i < rango.count; i++) {
        doc.switchToPage(rango.start + i);
        doc.fillColor(SUAVE).font("Helvetica").fontSize(8).text(`Página ${i + 1} de ${rango.count}`, M, H - 46, {
            width: ancho,
            align: "right",
            lineBreak: false,
        });
    }

    doc.end();
};