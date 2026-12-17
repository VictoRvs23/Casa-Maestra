import fs from "fs";
import path from "path";
import { fileURLToPath } from "url";
import PDFDocument from "pdfkit";

const METODOS = { transferencia: "Transferencia bancaria", credito: "Tarjeta de crédito", debito: "Tarjeta de débito" };

const CAFE = "#845736";
const OSCURO = "#3b2a1a";
const PAPEL = "#fbf7ee";
const BEIGE = "#efe3cc";
const LINEA = "#c9b28d";
const VERDE = "#2f6a53";

const LOGO = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../assets/logo-comprobante.png");

const fechaHora = (valor) =>
    valor
        ? new Date(valor).toLocaleString("es-CL", { timeZone: "America/Santiago", dateStyle: "long", timeStyle: "short" })
        : "";

const onda = (doc, x1, x2, y) => {
    const paso = 14;
    doc.moveTo(x1, y);
    for (let x = x1; x < x2; x += paso) {
        doc.bezierCurveTo(x + paso / 3, y - 2.5, x + (2 * paso) / 3, y + 2.5, Math.min(x + paso, x2), y);
    }
    doc.lineWidth(1).strokeColor(CAFE).stroke();
};

export const enviarBoletaPdf = (res, d) => {
    const doc = new PDFDocument({ size: "A4", margin: 0, info: { Title: `Comprobante de pago ${d.numero}`, Author: "Casa Maestra" } });
    const W = doc.page.width;
    const H = doc.page.height;
    const M = 64;
    const ancho = W - M * 2;
    const hayLogo = fs.existsSync(LOGO);

    res.setHeader("Content-Type", "application/pdf");
    res.setHeader("Content-Disposition", `inline; filename="comprobante-${d.numero}.pdf"`);
    doc.pipe(res);

    {/* papel y marco doble */}
    doc.rect(0, 0, W, H).fill(PAPEL);
    doc.roundedRect(24, 24, W - 48, H - 48, 6).lineWidth(2).strokeColor(CAFE).stroke();
    doc.roundedRect(31, 31, W - 62, H - 62, 4).lineWidth(0.6).strokeColor(LINEA).stroke();

    {/* marca de agua */}
    if (hayLogo) {
        doc.save().opacity(0.06).image(LOGO, W / 2 - 170, H / 2 - 150, { width: 340 }).restore();
    }

    {/* encabezado */}
    let y = 64;
    if (hayLogo) doc.image(LOGO, M, y, { fit: [52, 70] });
    doc.fillColor(CAFE).font("Times-Bold").fontSize(30).text("Casa Maestra", M + (hayLogo ? 68 : 0), y + 14, { lineBreak: false });
    doc.fillColor(OSCURO).font("Times-Italic").fontSize(13).text("Comprobante de pago", M + (hayLogo ? 68 : 0), y + 48, { lineBreak: false });

    {/* recuadro con número */}
    const bx = W - M - 150;
    doc.roundedRect(bx, y + 8, 150, 56, 5).lineWidth(1.2).strokeColor(CAFE).stroke();
    doc.fillColor(CAFE).font("Helvetica-Bold").fontSize(7.5).text("N° DE COMPROBANTE", bx, y + 18, { width: 150, align: "center", characterSpacing: 1 });
    doc.fillColor(OSCURO).font("Times-Bold").fontSize(19).text(d.numero, bx, y + 34, { width: 150, align: "center" });

    y += 94;
    onda(doc, M, W - M, y);

    {/* residente */}
    y += 34;
    doc.fillColor(CAFE).font("Helvetica-Bold").fontSize(8).text("RECIBIMOS DE", M, y, { characterSpacing: 1.2 });
    doc.fillColor(OSCURO).font("Times-Bold").fontSize(19).text(d.residente || "—", M, y + 14, { width: ancho });
    doc.fillColor("#6b5a4a").font("Helvetica").fontSize(10).text(d.email || "", M, y + 38, { width: ancho });

    {/* detalle */}
    y += 96;
    doc.fillColor(CAFE).font("Helvetica-Bold").fontSize(8).text("DETALLE DEL PAGO", M, y, { characterSpacing: 1.2 });
    y += 20;

    const filas = [
        ["Concepto", d.concepto],
        [d.etiqueta_periodo || "Periodo", d.periodo],
        ["Vencimiento", d.vence],
        ["Método de pago", METODOS[d.metodo] || d.metodo || "—"],
        ["Fecha de pago", fechaHora(d.fecha_pago)],
    ];
    for (const [etiqueta, valor] of filas.filter(([, v]) => v)) {
        doc.fillColor("#6b5a4a").font("Helvetica").fontSize(10).text(etiqueta, M, y, { lineBreak: false });
        doc.fillColor(OSCURO).font("Helvetica-Bold").fontSize(11).text(String(valor), M + 150, y - 1, { width: ancho - 150 });
        y += 30;
        doc.moveTo(M, y - 10).lineTo(W - M, y - 10).dash(1.5, { space: 3 }).lineWidth(0.7).strokeColor(LINEA).stroke().undash();
    }

    {/* total + sello */}
    y += 30;
    doc.roundedRect(M, y, ancho, 92, 6).fillAndStroke(BEIGE, CAFE);
    doc.fillColor(CAFE).font("Helvetica-Bold").fontSize(8).text("TOTAL PAGADO", M + 24, y + 22, { characterSpacing: 1.2, lineBreak: false });
    doc.fillColor(OSCURO).font("Times-Bold").fontSize(38).text(`$${Number(d.monto).toLocaleString("es-CL")}`, M + 24, y + 38, { lineBreak: false });

    {/* sello PAGADO */}
    const sx = W - M - 92;
    const sy = y + 46;
    doc.save().translate(sx, sy).rotate(-12);
    doc.circle(0, 0, 38).lineWidth(2.2).strokeColor(VERDE).stroke();
    doc.circle(0, 0, 33).lineWidth(0.8).strokeColor(VERDE).stroke();
    doc.fillColor(VERDE).font("Times-Bold").fontSize(14).text("PAGADO", -38, -8, { width: 76, align: "center", lineBreak: false });
    doc.font("Helvetica").fontSize(6.5).text("CASA MAESTRA", -38, 10, { width: 76, align: "center", characterSpacing: 1, lineBreak: false });
    doc.restore();

    {/* pie */}
    const py = H - 118;
    onda(doc, M, W - M, py);
    doc.fillColor("#6b5a4a").font("Times-Italic").fontSize(9.5).text(
        "Gracias por ser parte de Casa Maestra. Este documento es un comprobante interno de pago y no reemplaza a una boleta o factura tributaria.",
        M,
        py + 14,
        { width: ancho, align: "center", lineGap: 2 }
    );
    doc.fillColor(LINEA).font("Helvetica").fontSize(7.5).text(`Emitido el ${fechaHora(new Date())}`, M, py + 48, { width: ancho, align: "center" });

    doc.end();
};