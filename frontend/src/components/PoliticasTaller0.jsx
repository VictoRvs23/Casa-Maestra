import React, { useEffect, useRef } from "react";

const DATOS_PAGO = {
  titular: "[---]",
  rut: "[---]",
  cuenta: "[---]",
  correo: "[---]",
};

const plata = (n) => `$${Number(n).toLocaleString("es-CL")}`;

export default function PoliticasTaller0({ precio, enviando, onAceptar, onRechazar }) {
  const caja = useRef(null);

  useEffect(() => {
    caja.current?.focus();
    const alTeclear = (e) => {
      if (e.key === "Escape" && !enviando) onRechazar();
    };
    document.addEventListener("keydown", alTeclear);
    return () => document.removeEventListener("keydown", alTeclear);
  }, [enviando, onRechazar]);

  return (
    <div className="modal-overlay">
      <div
        className="modal-box e0-pol"
        role="dialog"
        aria-modal="true"
        aria-labelledby="e0-pol-titulo"
        tabIndex={-1}
        ref={caja}
      >
        <div className="e0-pol-cabecera">
          <h2 id="e0-pol-titulo">
            Políticas de <em>contratación</em>
          </h2>
          <p className="e0-pol-sub">Taller 0</p>
          <p>
            El Taller 0 es un espacio de Casa Maestra destinado al arriendo por hora a objeto de desarrollar toda clase
            de artes y oficios.
          </p>
        </div>

        <div className="e0-pol-cuerpo">
          <h3>Precio, reservas y pagos</h3>
          <p>
            <b>Valor por hora:</b> el valor por hora es de {plata(precio || 15000)}, IVA incluido.
          </p>
          <p>
            <b>Confirmación de reserva:</b> toda reserva se considera confirmada únicamente al momento de recibir el
            comprobante de pago del 100% del valor respectivo, enviado por correo electrónico a {DATOS_PAGO.correo}.
          </p>
          <p>
            <b>Cuenta de transferencia</b> — al confirmar tu reserva, realiza la transferencia a:
          </p>
          <div className="e0-pol-banco">
            <strong>{DATOS_PAGO.titular}</strong>
            <span>RUT: {DATOS_PAGO.rut}</span>
            <span>{DATOS_PAGO.cuenta}</span>
            <span>{DATOS_PAGO.correo}</span>
            <span>Asunto: Pago Reserva [NOMBRE DEL TALLER O ENCARGADO]</span>
          </div>
          <p>
            <b>Canales de confirmación oficial:</b> el o los comprobantes deben enviarse por correo electrónico a{" "}
            {DATOS_PAGO.correo}.
          </p>
          <p>
            <b>Plazo de pago:</b> mantenemos tu reserva por un máximo de 1 hora desde la solicitud. Si en ese plazo no
            envías el comprobante de pago, el cupo se libera automáticamente.
          </p>
          <p>
            <b>Puntualidad y multa por retraso:</b> se otorgan 20 minutos de tolerancia, contados desde el término del
            periodo agendado. Pasado ese plazo, se cobrará media hora extra.
          </p>
          <p>
            <b>Emisión de documentos:</b> se emitirá la boleta o factura respectiva una vez terminado el taller, o a más
            tardar dentro de los cinco días hábiles siguientes. Los datos de facturación deben enviarse al correo{" "}
            {DATOS_PAGO.correo}.
          </p>

          <h3>Cancelaciones y reagendamientos</h3>
          <p>
            Toda cancelación o reagendamiento debe solicitarse con al menos 7 días hábiles de anticipación para evitar
            cargos. Los plazos y condiciones específicas son:
          </p>
          <ul>
            <li>
              <b>Con 15 días hábiles de anticipación:</b> puedes reagendar tu participación sin costo adicional.
            </li>
            <li>
              <b>Entre 14 y 7 días hábiles de anticipación:</b> se permite reagendar abonando el 50% del valor total de
              la nueva fecha. El otro 50% debe pagarse 24 horas antes de la nueva fecha agendada.
            </li>
            <li>
              <b>Menos de 7 días hábiles de anticipación:</b> no es posible reagendar ni realizar devolución del pago.
              Para participar en otra fecha será necesario reservar nuevamente según las políticas ya expuestas.
            </li>
          </ul>

          <h3>Uso y calidad</h3>
          <p>
            <b>Preparación del espacio:</b> toda persona que agende un espacio en Taller 0 se compromete a asistir con
            20 minutos de antelación a su inicio, para preparar las instalaciones y ofrecer la mejor experiencia al
            alumno o asistente. Este tiempo previo no tiene costo.
          </p>
          <ul>
            <li>La inscripción es personal e intransferible.</li>
            <li>Las actividades realizadas en Casa Maestra deben observar un clima de respeto entre participantes y talleristas.</li>
            <li>
              Los talleristas son responsables de traer sus propios manteles para proteger las mesas, y de evitar el uso
              de herramientas, pegamentos, pinturas u otros materiales que puedan dañar su superficie en contacto
              directo.
            </li>
            <li>
              Al finalizar la actividad, el espacio debe quedar limpio y ordenado, en las mismas condiciones en que fue
              entregado. Los talleristas son responsables de la limpieza y cuidado de los espacios comunes y sus
              implementos durante la realización de su taller.
            </li>
            <li>No se permite fumar en interiores ni consumir alcohol durante las actividades.</li>
          </ul>

          <h3>Difusión y promoción</h3>
          <p>Ofrecemos dos modalidades de apoyo en la difusión de tu actividad:</p>
          <ul>
            <li>
              <b>Difusión conjunta:</b> Casa Maestra diseña el afiche. Se publica en el feed fijo y en historias de
              @casamaestra_cl. Tiene un costo adicional de $10.000.
            </li>
            <li>
              <b>Apoyo en difusión:</b> el tallerista diseña su propio afiche. No se publica en el feed, pero se comparte
              en historias 3 veces por semana.
            </li>
          </ul>
          <p>
            Durante algunos talleres se podrán tomar fotografías y videos para difusión en redes sociales. Si no deseas
            aparecer en estos registros, por favor avísanos previamente.
          </p>

          <h3>Aceptación y actualización de políticas</h3>
          <p>
            Estas políticas están pensadas para asegurar una experiencia clara y justa para todos y todas. Casa Maestra
            podrá actualizarlas cuando sea necesario, siempre informando a los participantes con la debida antelación.
            Las presentes políticas corresponden al segundo semestre del año 2026. Al aceptar estas políticas y
            realizar tu reserva, las aceptas íntegramente.
          </p>
        </div>

        <div className="e0-pol-pie">
          <p>Al aceptar, confirmas que leíste estas políticas y apartaremos tus horas por 1 hora.</p>
          <div className="modal-actions">
            <button type="button" className="btn-ghost" onClick={onRechazar} disabled={enviando}>
              Rechazar
            </button>
            <button type="button" className="btn-primary" onClick={onAceptar} disabled={enviando}>
              {enviando ? "Agendando..." : "Aceptar términos"}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}