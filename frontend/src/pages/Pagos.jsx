import React, { useEffect, useRef, useState, useCallback } from "react";
import { Navigate, useSearchParams } from "react-router-dom";
import Navbar from "../components/Navbar.jsx";
import Footer from "../components/Footer.jsx";
import { useAuth } from "../context/AuthContext";
import { useAlerta } from "../context/AlertaContext.jsx";
import { getMisPagos, enviarComprobante, abrirArchivoPago, iniciarWebpay, enviarAWebpay } from "../services/pago.services.js";
import PagosAdmin from "./PagosAdmin.jsx";
import "../styles/Pagos.css";

export const plata = (n) => `$${Number(n || 0).toLocaleString("es-CL")}`;

export const ETIQUETAS = {
  pendiente: "Pendiente",
  vencido: "Vencido",
  por_revisar: "Por revisar",
  pagado: "Pagado",
  cancelado: "Cancelado",
};

export function Estado({ valor }) {
  return <span className={`pg-estado ${valor}`}>{ETIQUETAS[valor] || valor}</span>;
}

const pagoVencido = (p) => p.estado === "cancelado" || p.estado_visible === "vencido";

const METODOS = { transferencia: "Transferencia", credito: "Tarjeta de crédito", debito: "Tarjeta de débito" };

const RESULTADOS_WEBPAY = {
  aprobado: ["Pago aprobado. Te enviaremos el comprobante a tu correo.", "exito"],
  rechazado: ["Tu tarjeta fue rechazada. Puedes intentar de nuevo o pagar por transferencia.", "error"],
  cancelado: ["Cancelaste el pago. No se hizo ningún cobro.", "advertencia"],
  expirado: ["Se acabó el tiempo para pagar. No se hizo ningún cobro.", "advertencia"],
  no_disponible: ["Este pago ya no está disponible. Si te cobraron, anulamos el cargo.", "advertencia"],
  error: ["No pudimos confirmar el pago con la tarjeta. Si te cobraron, se anulará el cargo.", "error"],
};

function PagosResidente() {
  const { alerta } = useAlerta();
  const [datos, setDatos] = useState(null);
  const [error, setError] = useState("");
  const [pagando, setPagando] = useState(null);
  const [archivo, setArchivo] = useState(null);
  const [enviando, setEnviando] = useState(false);
  const [yendoAWebpay, setYendoAWebpay] = useState(false);
  const [metodo, setMetodo] = useState("tarjeta");
  const [params, setParams] = useSearchParams();
  const avisado = useRef(false);

  const cargar = useCallback(async () => {
    try {
      setDatos(await getMisPagos());
      setError("");
    } catch (err) {
      setError(err.response?.data?.message || "No se pudieron cargar tus pagos.");
    }
  }, []);

  useEffect(() => {
    cargar();
  }, [cargar]);

  useEffect(() => {
    const resultado = params.get("webpay");
    if (!resultado || avisado.current) return;
    avisado.current = true;
    const [mensaje, tipo] = RESULTADOS_WEBPAY[resultado] || RESULTADOS_WEBPAY.error;
    alerta(mensaje, { tipo });
    setParams({}, { replace: true });
    cargar();
  }, [params, setParams, alerta, cargar]);

  const pagarConTarjeta = async (pago) => {
    setYendoAWebpay(true);
    try {
      enviarAWebpay(await iniciarWebpay(pago.id_pago));
    } catch (err) {
      alerta(err.response?.data?.message || "No se pudo iniciar el pago con tarjeta.", { tipo: "error" });
      setYendoAWebpay(false);
    }
  };

  const iniciarPago = (pago) => {
    if (metodo === "tarjeta") pagarConTarjeta(pago);
    else setPagando(pago);
  };

  const verArchivo = async (ruta) => {
    try {
      await abrirArchivoPago(ruta);
    } catch {
      alerta("No se pudo abrir el documento.", { tipo: "error" });
    }
  };

  const elegirArchivo = (e) => {
    const f = e.target.files?.[0];
    e.target.value = "";
    if (!f) return;
    if (!["image/jpeg", "image/png", "image/webp", "application/pdf"].includes(f.type)) {
      alerta("Sube una imagen (JPG, PNG, WEBP) o un PDF.", { tipo: "advertencia" });
      return;
    }
    if (f.size > 5 * 1024 * 1024) {
      alerta("El archivo pesa más de 5 MB.", { tipo: "advertencia" });
      return;
    }
    setArchivo(f);
  };

  const cerrar = () => {
    if (enviando) return;
    setPagando(null);
    setArchivo(null);
  };

  const enviar = async () => {
    if (!archivo) return;
    setEnviando(true);
    try {
      await enviarComprobante(pagando.id_pago, archivo);
      alerta("Comprobante enviado. Lo revisaremos pronto.", { tipo: "exito" });
      setPagando(null);
      setArchivo(null);
      await cargar();
    } catch (err) {
      alerta(err.response?.data?.message || "No se pudo enviar el comprobante.", { tipo: "error" });
    } finally {
      setEnviando(false);
    }
  };

  const { asignacion, cuota_actual: cuota, reservas_taller0: reservas = [], historial = [], datos_transferencia: banco } = datos || {};

  const gruposReserva = Object.values(
    reservas.reduce((acc, p) => {
      const id = p.reserva.id_reserva;
      (acc[id] = acc[id] || { reserva: p.reserva, pagos: [] }).pagos.push(p);
      return acc;
    }, {})
  );

  return (
    <div className="pg-page">
      <Navbar />
      <div className="pg-hero">
        <h1>Pagos</h1>
        <p>Paga tus talleres y reservas, y revisa tu historial.</p>
      </div>

      <main className="pg-main">
        {!datos && !error && <p className="pg-estado-msg">Cargando tus pagos...</p>}
        {error && <p className="pg-estado-msg pg-error">{error}</p>}

        {datos && !asignacion && gruposReserva.length === 0 && (
          <div className="pg-panel pg-vacio">
            <h2>No tienes pagos pendientes</h2>
            <p>Si te asignan un taller o reservas el Taller 0, tus pagos aparecerán aquí.</p>
          </div>
        )}

        {datos && asignacion && (
          <>
            <section className="pg-panel pg-taller">
              <div className="pg-taller-info">
                <span className="pg-etiqueta">Tu taller</span>
                <h2>{asignacion.taller.nombre}</h2>
                <p>
                  Arriendo mensual de <strong>{plata(asignacion.monto_mensual)}</strong>, vence el día{" "}
                  {asignacion.dia_vencimiento} de cada mes.
                </p>
                {datos.comparte_con > 0 && (
                  <p className="pg-nota">
                    Compartes este taller con {datos.comparte_con} {datos.comparte_con === 1 ? "persona más" : "personas más"}. Tu parte del valor es{" "}
                    <strong>{plata(asignacion.monto_mensual)}</strong>.
                  </p>
                )}
              </div>

              {cuota ? (
                <div className="pg-cuota">
                  <span className="pg-etiqueta">Próximo pago · {cuota.periodo_nombre}</span>
                  <div className="pg-monto">{plata(cuota.monto)}</div>
                  <p className="pg-vence">Vence el {cuota.vence_texto}</p>
                  <Estado valor={cuota.estado_visible} />

                  {cuota.motivo_rechazo && cuota.estado === "pendiente" && (
                    <p className="pg-rechazo">Tu comprobante anterior fue rechazado: {cuota.motivo_rechazo}</p>
                  )}

                  {cuota.estado === "por_revisar" ? (
                    <p className="pg-nota">Recibimos tu comprobante. Te avisaremos cuando lo confirmemos.</p>
                  ) : cuota.habilitado ? (
                    <button type="button" className="btn-primary" onClick={() => iniciarPago(cuota)} disabled={yendoAWebpay}>
                      {yendoAWebpay ? "Redirigiendo..." : "Pagar ahora"}
                    </button>
                  ) : (
                    <p className="pg-nota">
                      Podrás pagar desde {datos.dias_habilitado} días antes del vencimiento.
                    </p>
                  )}
                </div>
              ) : (
                <div className="pg-cuota">
                  <p className="pg-nota">No tienes pagos pendientes por ahora.</p>
                </div>
              )}
            </section>

          </>
        )}

        {datos && (asignacion || gruposReserva.some((g) => g.pagos.some((p) => !pagoVencido(p)))) && (
          <section className="pg-panel">
            <h2>Método de pago</h2>
            <p className="pg-nota">Elige cómo quieres pagar. Se usará al pulsar el botón de pagar.</p>
            <div className="pg-metodos" role="radiogroup" aria-label="Método de pago">
              <button
                type="button"
                role="radio"
                aria-checked={metodo === "tarjeta"}
                className={metodo === "tarjeta" ? "seleccionado" : ""}
                onClick={() => setMetodo("tarjeta")}
              >
                <strong>Tarjeta de crédito o débito</strong>
                <span>Paga con Webpay y se confirma al instante.</span>
              </button>
              <button
                type="button"
                role="radio"
                aria-checked={metodo === "transferencia"}
                className={metodo === "transferencia" ? "seleccionado" : ""}
                onClick={() => setMetodo("transferencia")}
              >
                <strong>Transferencia</strong>
                <span>Transfiere y sube tu comprobante.</span>
              </button>
            </div>
            {metodo === "tarjeta" && datos.webpay?.pruebas && (
              <p className="pg-nota pg-prueba">
                Modo de pruebas: usa la tarjeta Visa 4051 8856 0044 6623, CVV 123 y cualquier fecha futura. Si te pide RUT y clave: 11.111.111-1 y 123.
              </p>
            )}
          </section>
        )}

        {datos && gruposReserva.length > 0 && (
          <section className="pg-panel">
            <h2>Reservas de Taller 0</h2>
            <ul className="pg-reservas">
              {gruposReserva.map((g) => (
                <li key={g.reserva.id_reserva} className="pg-reserva">
                  <div className="pg-reserva-cabeza">
                    <div className="pg-reserva-fecha">
                      <b>{Number(g.reserva.fecha.slice(8))}</b>
                      <small>{["ene", "feb", "mar", "abr", "may", "jun", "jul", "ago", "sep", "oct", "nov", "dic"][Number(g.reserva.fecha.slice(5, 7)) - 1]}</small>
                    </div>
                    <div className="pg-reserva-info">
                      <strong>{g.reserva.fecha_texto}</strong>
                      <span>{g.reserva.hora_inicio} a {g.reserva.hora_fin}</span>
                    </div>
                    <span className={`pg-estado ${g.reserva.estado === "confirmada" ? "pagado" : g.pagos.every(pagoVencido) ? "vencido" : "pendiente"}`}>
                      {g.reserva.estado === "confirmada" ? "Reserva confirmada" : g.pagos.every(pagoVencido) ? "Pago vencido" : "Falta el pago"}
                    </span>
                  </div>

                  {g.pagos.map((p) => (
                    <div key={p.id_pago} className="pg-reserva-pago">
                      <div className="pg-reserva-monto">
                        <span className="pg-etiqueta">{p.etiqueta}</span>
                        <strong>{plata(p.monto)}</strong>
                      </div>
                      <div className="pg-reserva-plazo">
                        {p.limite_texto && pagoVencido(p) && (
                          <>
                            <span className="pg-etiqueta">Venció el</span>
                            <span className="pg-plazo-vencido">{p.limite_texto}</span>
                            <small className="pg-rechazo">Se acabó el plazo y las horas fueron liberadas. Puedes agendar de nuevo.</small>
                          </>
                        )}
                        {p.limite_texto && p.estado === "pendiente" && !pagoVencido(p) && (
                          <>
                            <span className="pg-etiqueta">Pagar antes del</span>
                            <span>{p.limite_texto}</span>
                          </>
                        )}
                        {p.motivo_rechazo && p.estado === "pendiente" && (
                          <small className="pg-rechazo">Comprobante rechazado: {p.motivo_rechazo}</small>
                        )}
                      </div>
                      <div className="pg-reserva-accion">
                        {p.estado === "por_revisar" ? (
                          <span className="pg-estado por_revisar">Por revisar</span>
                        ) : pagoVencido(p) ? (
                          <button type="button" className="btn-primary pg-mini" disabled>
                            Vencido
                          </button>
                        ) : (
                          <button type="button" className="btn-primary pg-mini" onClick={() => iniciarPago(p)} disabled={yendoAWebpay}>
                            {yendoAWebpay ? "..." : "Pagar"}
                          </button>
                        )}
                      </div>
                    </div>
                  ))}
                </li>
              ))}
            </ul>
            <p className="pg-nota">
              Si no pagas dentro de 1 hora, la reserva se cancela sola. Para cancelar o reagendar una reserva ya confirmada, revisa las políticas del Taller 0 y escríbenos por Soporte.
            </p>
          </section>
        )}

        {datos && (
          <section className="pg-panel">
            <h2>Historial de pagos</h2>
            {historial.length === 0 ? (
              <p className="pg-nota">Todavía no tienes pagos registrados.</p>
            ) : (
              <div className="pg-tabla-wrap">
                <table className="pg-tabla">
                  <thead>
                    <tr>
                      <th>Periodo</th>
                      <th>Concepto</th>
                      <th>Método</th>
                      <th>Monto</th>
                      <th>Estado</th>
                      <th aria-label="Documento" />
                    </tr>
                  </thead>
                  <tbody>
                    {historial.map((p) => (
                      <tr key={p.id_pago}>
                        <td>{p.reserva ? p.reserva.fecha_texto : p.periodo_nombre}</td>
                        <td>{p.concepto}</td>
                        <td>{METODOS[p.metodo] || "—"}</td>
                        <td>{plata(p.monto)}</td>
                        <td><Estado valor={p.estado_visible} /></td>
                        <td>
                          {p.estado === "pagado" && (
                            <button type="button" className="btn-ghost pg-mini" onClick={() => verArchivo(`/pagos/${p.id_pago}/boleta`)}>
                              Ver PDF
                            </button>
                          )}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </section>
        )}
      </main>

      {pagando && (
        <div className="modal-overlay" onClick={(e) => e.target === e.currentTarget && cerrar()}>
          <div className="modal-box">
            <h2>Pagar por transferencia</h2>
            <p className="pg-nota">
              Transfiere <strong>{plata(pagando.monto)}</strong> a esta cuenta y sube el comprobante.
            </p>
            <dl className="pg-banco">
              <dt>Banco</dt><dd>{banco.banco}</dd>
              <dt>Tipo de cuenta</dt><dd>{banco.tipo_cuenta}</dd>
              <dt>N° de cuenta</dt><dd>{banco.numero_cuenta}</dd>
              <dt>Titular</dt><dd>{banco.titular}</dd>
              <dt>RUT</dt><dd>{banco.rut}</dd>
              <dt>Correo</dt><dd>{banco.correo}</dd>
            </dl>

            <div className="modal-field">
              <label>Comprobante (imagen o PDF, máx. 5 MB)</label>
              <div className="file-upload-container">
                <label className="custom-file-upload">
                  {archivo ? "Cambiar archivo" : "Subir archivo"}
                  <input
                    type="file"
                    accept="image/jpeg,image/png,image/webp,application/pdf"
                    onChange={elegirArchivo}
                    style={{ display: "none" }}
                  />
                </label>
                <span className="file-upload-name">{archivo ? archivo.name : "Ningún archivo seleccionado"}</span>
              </div>
            </div>

            <div className="modal-actions">
              <button type="button" className="btn-ghost" onClick={cerrar} disabled={enviando}>Cancelar</button>
              <button type="button" className="btn-primary" onClick={enviar} disabled={!archivo || enviando}>
                {enviando ? "Enviando..." : "Enviar comprobante"}
              </button>
            </div>
          </div>
        </div>
      )}

      <Footer />
    </div>
  );
}

export default function Pagos() {
  const { user } = useAuth();
  if (!user) return <Navigate to="/login" replace />;
  if (user.rol === "Admin" || user.rol === "Fundador/a") return <PagosAdmin />;
  return <PagosResidente />;
}