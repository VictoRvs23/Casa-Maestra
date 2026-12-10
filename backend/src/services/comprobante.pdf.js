import PDFDocument from "pdfkit";

const METODOS = { transferencia: "Transferencia bancaria", credito: "Tarjeta de crédito", debito: "Tarjeta de débito" };

const CAFE = "#845736";
const OSCURO = "#3b2a1a";

export const enviarBoletaPdf = (res, d) => {
    const doc = new PDFDocument({ size: "A5", margin: 40, info: { Title: `Comprobante de pago ${d.numero}` } });

    res.setHeader("Content-Type", "application/pdf");
    res.setHeader("Content-Disposition", `inline; filename="comprobante-${d.numero}.pdf"`);
    doc.pipe(res);

    doc.fillColor(CAFE).font("Helvetica-Bold").fontSize(24).text("Casa Maestra", { align: "center" });
    doc.moveDown(0.2).fillColor(OSCURO).font("Helvetica").fontSize(12).text("Comprobante de pago", { align: "center" });
    doc.moveDown(0.2).fontSize(10).text(`N° ${d.numero}`, { align: "center" });

    doc.moveDown(1);
    doc.moveTo(40, doc.y).lineTo(doc.page.width - 40, doc.y).lineWidth(1.5).strokeColor(CAFE).stroke();
    doc.moveDown(1);

    const fecha = d.fecha_pago
        ? new Date(d.fecha_pago).toLocaleString("es-CL", { timeZone: "America/Santiago", dateStyle: "long", timeStyle: "short" })
        : "";

    const filas = [
        ["Residente", d.residente],
        ["Correo", d.email],
        ["Concepto", d.concepto],
        ["Periodo", d.periodo],
        ["Vencimiento", d.vence],
        ["Método de pago", METODOS[d.metodo] || d.metodo || ""],
        ["Fecha de pago", fecha],
    ];

    for (const [etiqueta, valor] of filas) {
        const y = doc.y;
        doc.font("Helvetica-Bold").fontSize(10).fillColor(CAFE).text(etiqueta, 40, y, { width: 110 });
        doc.font("Helvetica").fillColor(OSCURO).text(String(valor), 155, y, { width: doc.page.width - 195 });
        doc.moveDown(0.6);
    }

    doc.moveDown(0.6);
    doc.font("Helvetica-Bold").fontSize(11).fillColor(CAFE).text("Monto pagado", 40);
    doc.font("Helvetica-Bold").fontSize(26).fillColor(OSCURO).text(`$${Number(d.monto).toLocaleString("es-CL")}`, 40);
    doc.moveDown(0.3).font("Helvetica-Bold").fontSize(11).fillColor("#2f6a53").text("PAGADO");

    doc.moveDown(2);
    doc.font("Helvetica").fontSize(8).fillColor("#6b5a4a").text(
        "Este documento es un comprobante interno de Casa Maestra y no reemplaza a una boleta o factura tributaria.",
        40,
        doc.y,
        { width: doc.page.width - 80, align: "center" }
    );

    doc.end();
};