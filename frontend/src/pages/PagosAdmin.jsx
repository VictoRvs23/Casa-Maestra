import React, { useEffect, useState, useCallback } from "react";
import { useNavigate } from "react-router-dom";
import { ArrowLeft } from "@sketchicon/lucide";
import Icono from "../components/Icono.jsx";
import useVolver from "../hooks/useVolver.js";
import Navbar from "../components/Navbar.jsx";
import Footer from "../components/Footer.jsx";
import { useAlerta } from "../context/AlertaContext.jsx";
import {
  getPagosAdmin,
  getAsignaciones,
  getOpcionesAsignacion,
  asignarTaller,
  modificarAsignacion,
  terminarAsignacion,
  revisarPago,
  abrirArchivoPago,
  descargarInforme,
} from "../services/pago.services.js";
import { getSolicitudesArriendo, resolverSolicitudArriendo } from "../services/arriendo.services.js";
import { plata, Estado } from "./Pagos.jsx";
import ResumenPagos from "./ResumenPagos.jsx";
import "../styles/Pagos.css";
import "../styles/TallerDetalle.css";

const mesActual = () => {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`;
};
const primerVence = (inicio, dia) => {
  if (!inicio || !dia) return "";
  const [anio, mes] = inicio.split("-").map(Number);
  const ultimo = new Date(Date.UTC(anio, mes + 1, 0)).getUTCDate();
  const fecha = new Date(Date.UTC(anio, mes, Math.min(Number(dia), ultimo)));
  return fecha.toLocaleDateString("es-CL", { timeZone: "UTC", day: "numeric", month: "long", year: "numeric" });
};

const mesLargo = (fecha) =>
  new Date(`${String(fecha).slice(0, 7)}-01T12:00:00`).toLocaleDateString("es-CL", { month: "long", year: "numeric" });

const ESTADO_SOLICITUD = {
  pendiente: { texto: "Pendiente", clase: "pendiente" },
  aprobada: { texto: "Aprobada", clase: "pagado" },
  rechazada: { texto: "Rechazada", clase: "vencido" },
  cancelada: { texto: "Cancelada", clase: "cancelado" },
};

const hoyISO = () => {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
};

export default function PagosAdmin() {
  const { alerta, confirmar } = useAlerta();
  const navigate = useNavigate();
  const { desdeDashboard, destino, etiqueta } = useVolver("/");
  const [pestana, setPestana] = useState(() =>
    new URLSearchParams(window.location.search).get("pestana") === "solicitudes" ? "solicitudes" : "resumen"
  );
  const tipo = pestana === "taller0" ? "taller0" : "taller_mensual";
  const [mes, setMes] = useState(mesActual());
  const [estado, setEstado] = useState("");
  const [q, setQ] = useState("");
  const [busqueda, setBusqueda] = useState("");
  const [page, setPage] = useState(1);
  const [datos, setDatos] = useState(null);
  const [asignaciones, setAsignaciones] = useState([]);
  const [error, setError] = useState("");

  const [solicitudes, setSolicitudes] = useState(null);
  const [estadoSol, setEstadoSol] = useState("pendiente");
  const [pageSol, setPageSol] = useState(1);
  const [cuentasSol, setCuentasSol] = useState({ pendiente: 0 });
  const [revisandoSol, setRevisandoSol] = useState(null);
  const [rechazandoSol, setRechazandoSol] = useState(false);
  const [motivoSol, setMotivoSol] = useState("");

  const [revisando, setRevisando] = useState(null);
  const [rechazando, setRechazando] = useState(false);
  const [motivo, setMotivo] = useState("");
  const [guardando, setGuardando] = useState(false);

  const [editando, setEditando] = useState(null);
  const [formEdicion, setFormEdicion] = useState({ monto_mensual: "", dia_vencimiento: "" });
  const [asignando, setAsignando] = useState(false);
  const [opciones, setOpciones] = useState({ residentes: [], talleres: [] });
  const [form, setForm] = useState({ id_usuario: "", id_taller: "", monto_mensual: "", dia_vencimiento: 5, fecha_inicio: hoyISO(), repartir: false });

  const cargarPagos = useCallback(async () => {
    try {
      setDatos(await getPagosAdmin({ tipo, mes, estado, q, page, limit: 10 }));
      setError("");
    } catch (err) {
      setError(err.response?.data?.message || "No se pudieron cargar los pagos.");
    }
  }, [tipo, mes, estado, q, page]);

  const cargarAsignaciones = useCallback(async () => {
    try {
      setAsignaciones(await getAsignaciones());
    } catch (err) {
      alerta(err.response?.data?.message || "No se pudieron cargar las asignaciones.", { tipo: "error" });
    }
  }, [alerta]);

  const cargarSolicitudes = useCallback(async () => {
    try {
      const r = await getSolicitudesArriendo({ estado: estadoSol, page: pageSol, limit: 10 });
      setSolicitudes(r);
      setCuentasSol(r.cuentas);
    } catch (err) {
      alerta(err.response?.data?.message || "No se pudieron cargar las solicitudes.", { tipo: "error" });
    }
  }, [estadoSol, pageSol, alerta]);

  useEffect(() => { cargarSolicitudes(); }, [cargarSolicitudes]);

  useEffect(() => { cargarPagos(); }, [cargarPagos]);
  useEffect(() => { if (pestana === "asignaciones") cargarAsignaciones(); }, [pestana, cargarAsignaciones]);

  useEffect(() => {
    const t = setTimeout(() => { setQ(busqueda.trim()); setPage(1); }, 350);
    return () => clearTimeout(t);
  }, [busqueda]);

  const verArchivo = async (ruta) => {
    try { await abrirArchivoPago(ruta); } catch { alerta("No se pudo abrir el archivo.", { tipo: "error" }); }
  };

  const abrirSolicitud = (s) => { setRevisandoSol(s); setRechazandoSol(false); setMotivoSol(""); };
  const cerrarSolicitud = () => { if (!guardando) setRevisandoSol(null); };

  const resolverSolicitud = async (accion) => {
    if (accion === "rechazar" && motivoSol.trim().length < 3) {
      alerta("Escribe el motivo del rechazo.", { tipo: "advertencia" });
      return;
    }
    setGuardando(true);
    try {
      const r = await resolverSolicitudArriendo(revisandoSol.id_solicitud, { accion, motivo: motivoSol.trim() || undefined });
      alerta(r.message, { tipo: "exito" });
      setRevisandoSol(null);
      await cargarSolicitudes();
    } catch (err) {
      alerta(err.response?.data?.message || "No se pudo guardar la revisión.", { tipo: "error" });
    } finally {
      setGuardando(false);
    }
  };

  const abrirRevision = (p) => { setRevisando(p); setRechazando(false); setMotivo(""); };
  const cerrarRevision = () => { if (!guardando) setRevisando(null); };

  const resolver = async (accion) => {
    if (accion === "rechazar" && motivo.trim().length < 3) {
      alerta("Escribe el motivo del rechazo.", { tipo: "advertencia" });
      return;
    }
    setGuardando(true);
    try {
      const r = await revisarPago(revisando.id_pago, { accion, motivo: motivo.trim() || undefined });
      alerta(r.message, { tipo: "exito" });
      setRevisando(null);
      await cargarPagos();
    } catch (err) {
      alerta(err.response?.data?.message || "No se pudo guardar la revisión.", { tipo: "error" });
    } finally {
      setGuardando(false);
    }
  };

  const abrirAsignar = async () => {
    try {
      setOpciones(await getOpcionesAsignacion());
      setForm({ id_usuario: "", id_taller: "", monto_mensual: "", dia_vencimiento: 5, fecha_inicio: hoyISO(), repartir: false });
      setAsignando(true);
    } catch (err) {
      alerta(err.response?.data?.message || "No se pudieron cargar las opciones.", { tipo: "error" });
    }
  };

  const tallerElegido = opciones.talleres.find((x) => String(x.id_taller) === String(form.id_taller));
  const compartido = tallerElegido && tallerElegido.ocupantes.length > 0;
  const parteIgual = compartido ? Math.round(tallerElegido.precio / (tallerElegido.ocupantes.length + 1)) : 0;

  const cambiarTaller = (id) => {
    const t = opciones.talleres.find((x) => String(x.id_taller) === id);
    const comparte = Boolean(t && t.ocupantes.length > 0);
    setForm((f) => ({
      ...f,
      id_taller: id,
      repartir: comparte,
      monto_mensual: t ? (comparte ? Math.round(t.precio / (t.ocupantes.length + 1)) : t.precio) : "",
    }));
  };

  const alternarRepartir = (activo) => {
    setForm((f) => ({ ...f, repartir: activo, monto_mensual: activo ? parteIgual : tallerElegido.precio }));
  };

  const guardarAsignacion = async (e) => {
    e.preventDefault();
    setGuardando(true);
    try {
      await asignarTaller({
        id_usuario: Number(form.id_usuario),
        id_taller: Number(form.id_taller),
        monto_mensual: Number(form.monto_mensual),
        dia_vencimiento: Number(form.dia_vencimiento),
        fecha_inicio: form.fecha_inicio,
        repartir: form.repartir,
      });
      alerta("Taller asignado.", { tipo: "exito" });
      setAsignando(false);
      await Promise.all([cargarPagos(), cargarAsignaciones()]);
    } catch (err) {
      alerta(err.response?.data?.message || "No se pudo asignar el taller.", { tipo: "error" });
    } finally {
      setGuardando(false);
    }
  };

  const abrirEdicion = (a) => {
    setFormEdicion({ monto_mensual: a.monto_mensual, dia_vencimiento: a.dia_vencimiento });
    setEditando(a);
  };

  const guardarEdicion = async (e) => {
    e.preventDefault();
    setGuardando(true);
    try {
      await modificarAsignacion(editando.id_asignacion, {
        monto_mensual: Number(formEdicion.monto_mensual),
        dia_vencimiento: Number(formEdicion.dia_vencimiento),
      });
      alerta("Asignación actualizada.", { tipo: "exito" });
      setEditando(null);
      await Promise.all([cargarPagos(), cargarAsignaciones()]);
    } catch (err) {
      alerta(err.response?.data?.message || "No se pudo actualizar la asignación.", { tipo: "error" });
    } finally {
      setGuardando(false);
    }
  };

  const terminar = async (a) => {
    const ok = await confirmar(
      `¿Terminar la asignación de ${a.usuario.nombre} ${a.usuario.apellido} en ${a.taller.nombre}? Se borrarán sus cuotas futuras sin pagar.`
    );
    if (!ok) return;
    try {
      await terminarAsignacion(a.id_asignacion);
      alerta("Asignación terminada.", { tipo: "exito" });
      await Promise.all([cargarPagos(), cargarAsignaciones()]);
    } catch (err) {
      alerta(err.response?.data?.message || "No se pudo terminar la asignación.", { tipo: "error" });
    }
  };

  const k = datos?.kpis;

  return (
    <div className="pg-page">
      <Navbar />
      {desdeDashboard && (
        <div className="detalle-esquina">
          <button type="button" className="detalle-volver" aria-label={etiqueta} title={etiqueta} onClick={() => navigate(destino)}>
            <Icono icon={ArrowLeft} size={18} />
          </button>
        </div>
      )}
      <div className="pg-hero">
        <h1>Pagos</h1>
        <p>Controla los arriendos mensuales de los talleres.</p>
      </div>

      <main className="pg-main">
        <div className="pg-tabs" role="tablist">
          <button type="button" role="tab" className={`pg-tab ${pestana === "resumen" ? "activo" : ""}`} onClick={() => setPestana("resumen")}>
            Resumen
          </button>
          <button type="button" role="tab" className={`pg-tab ${pestana === "pagos" ? "activo" : ""}`} onClick={() => { setPestana("pagos"); setPage(1); }}>
            Pagos de talleres
          </button>
          <button type="button" role="tab" className={`pg-tab ${pestana === "taller0" ? "activo" : ""}`} onClick={() => { setPestana("taller0"); setPage(1); }}>
            Taller 0
          </button>
          <button type="button" role="tab" className={`pg-tab ${pestana === "asignaciones" ? "activo" : ""}`} onClick={() => setPestana("asignaciones")}>
            Asignaciones
          </button>
          <button type="button" role="tab" className={`pg-tab ${pestana === "solicitudes" ? "activo" : ""}`} onClick={() => setPestana("solicitudes")}>
            Solicitudes{cuentasSol.pendiente > 0 ? ` (${cuentasSol.pendiente})` : ""}
          </button>
        </div>

        {pestana === "resumen" && <ResumenPagos />}

        {(pestana === "pagos" || pestana === "taller0") && (
          <>
            {k && (
              <div className="pg-kpis">
                <div className="pg-kpi"><span>Recaudado</span><strong>{plata(k.recaudado)}</strong></div>
                <div className="pg-kpi"><span>Pendiente</span><strong>{plata(k.pendiente)}</strong></div>
                <div className="pg-kpi vencido"><span>Vencido</span><strong>{plata(k.vencido)}</strong></div>
                <div className="pg-kpi"><span>Por revisar</span><strong>{k.por_revisar}</strong></div>
              </div>
            )}

            <div className="pg-filtros">
              <input type="search" placeholder="Buscar residente o taller" value={busqueda} onChange={(e) => setBusqueda(e.target.value)} />
              <input type="month" value={mes} onChange={(e) => { setMes(e.target.value); setPage(1); }} aria-label="Mes" />
              <select value={estado} onChange={(e) => { setEstado(e.target.value); setPage(1); }} aria-label="Estado">
                <option value="">Todos (sin cancelados)</option>
                <option value="pendiente">Pendiente</option>
                <option value="vencido">Vencido</option>
                <option value="por_revisar">Por revisar</option>
                <option value="pagado">Pagado</option>
                <option value="cancelado">Cancelado</option>
              </select>
              <button
                type="button"
                className="btn-ghost"
                disabled={!mes}
                onClick={() => descargarInforme(mes).catch(() => alerta("No se pudo generar el informe.", { tipo: "error" }))}
              >
                Informe PDF
              </button>
            </div>

            {error && <p className="pg-estado-msg pg-error">{error}</p>}

            <section className="pg-panel">
              {datos && datos.pagos.length === 0 ? (
                <p className="pg-nota">No hay pagos con esos filtros.</p>
              ) : (
                <div className="pg-tabla-wrap">
                  <table className="pg-tabla">
                    <thead>
                      {pestana === "taller0" ? (
                        <tr>
                          <th>Cliente</th>
                          <th>Reserva</th>
                          <th>Pago</th>
                          <th>Monto</th>
                          <th>Plazo</th>
                          <th>Estado</th>
                          <th aria-label="Acciones" />
                        </tr>
                      ) : (
                        <tr>
                          <th>Residente</th>
                          <th>Taller</th>
                          <th>Periodo</th>
                          <th>Vence</th>
                          <th>Monto</th>
                          <th>Estado</th>
                          <th aria-label="Acciones" />
                        </tr>
                      )}
                    </thead>
                    <tbody>
                      {datos?.pagos.map((p) => (
                        <tr key={p.id_pago}>
                          <td>{p.usuario.nombre} {p.usuario.apellido}</td>
                          {pestana === "taller0" ? (
                            <>
                              <td>
                                {p.reserva ? `${p.reserva.fecha_texto}, ${p.reserva.hora_inicio} a ${p.reserva.hora_fin}` : "—"}
                              </td>
                              <td>{p.etiqueta}</td>
                              <td>{plata(p.monto)}</td>
                              <td>{p.limite_texto || "—"}</td>
                            </>
                          ) : (
                            <>
                              <td>{p.concepto}</td>
                              <td>{p.periodo_nombre}</td>
                              <td>{p.vence_texto}</td>
                              <td>{plata(p.monto)}</td>
                            </>
                          )}
                          <td><Estado valor={p.estado_visible} /></td>
                          <td className="pg-acciones">
                            {p.estado === "por_revisar" && (
                              <button type="button" className="btn-primary pg-mini" onClick={() => abrirRevision(p)}>Revisar</button>
                            )}
                            {p.estado === "pagado" && (
                              <button type="button" className="btn-ghost pg-mini" onClick={() => verArchivo(`/pagos/${p.id_pago}/boleta`)}>PDF</button>
                            )}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}

              {datos && datos.totalPages > 1 && (
                <div className="pg-paginas">
                  <button type="button" className="btn-ghost pg-mini" disabled={page <= 1} onClick={() => setPage(page - 1)}>Anterior</button>
                  <span>Página {page} de {datos.totalPages}</span>
                  <button type="button" className="btn-ghost pg-mini" disabled={page >= datos.totalPages} onClick={() => setPage(page + 1)}>Siguiente</button>
                </div>
              )}
            </section>
          </>
        )}

        {pestana === "asignaciones" && (
          <>
            <div className="pg-filtros">
              <button type="button" className="btn-primary" onClick={abrirAsignar}>Asignar taller</button>
            </div>
            <section className="pg-panel">
              {asignaciones.length === 0 ? (
                <p className="pg-nota">No hay talleres asignados.</p>
              ) : (
                <div className="pg-tabla-wrap">
                  <table className="pg-tabla">
                    <thead>
                      <tr><th>Taller</th><th>Residente</th><th>Mensual</th><th>Vence el día</th><th>Desde</th><th aria-label="Acciones" /></tr>
                    </thead>
                    <tbody>
                      {asignaciones.map((a) => (
                        <tr key={a.id_asignacion}>
                          <td>
                            {a.taller.nombre}
                            {asignaciones.filter((x) => x.taller.id_taller === a.taller.id_taller).length > 1 && (
                              <span className="pg-chip">Compartido</span>
                            )}
                          </td>
                          <td>{a.usuario.nombre} {a.usuario.apellido}</td>
                          <td>{plata(a.monto_mensual)}</td>
                          <td>{a.dia_vencimiento}</td>
                          <td>{a.fecha_inicio}</td>
                          <td className="pg-acciones">
                            <button type="button" className="btn-ghost pg-mini" onClick={() => abrirEdicion(a)}>Editar</button>
                            <button type="button" className="btn-ghost pg-mini" onClick={() => terminar(a)}>Terminar</button>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </section>
          </>
        )}

        {pestana === "solicitudes" && (
          <>
            <div className="pg-filtros">
              <select value={estadoSol} onChange={(e) => { setEstadoSol(e.target.value); setPageSol(1); }} aria-label="Estado de la solicitud">
                <option value="pendiente">Pendientes</option>
                <option value="aprobada">Aprobadas</option>
                <option value="rechazada">Rechazadas</option>
                <option value="todas">Todas</option>
              </select>
            </div>
            <section className="pg-panel">
              {solicitudes && solicitudes.solicitudes.length === 0 ? (
                <p className="pg-nota">No hay solicitudes en esta lista.</p>
              ) : (
                <div className="pg-tabla-wrap">
                  <table className="pg-tabla">
                    <thead>
                      <tr><th>Solicitante</th><th>Taller</th><th>Período</th><th>Rubro</th><th>Enviada</th><th>Estado</th><th aria-label="Acciones" /></tr>
                    </thead>
                    <tbody>
                      {solicitudes?.solicitudes.map((s) => (
                        <tr key={s.id_solicitud}>
                          <td>{s.nombre} {s.apellido}</td>
                          <td>{s.taller?.nombre}</td>
                          <td>{mesLargo(s.mes_inicio)} · {s.meses} {s.meses === 1 ? "mes" : "meses"}</td>
                          <td>{s.rubro}</td>
                          <td>{new Date(s.created_at).toLocaleDateString("es-CL")}</td>
                          <td>
                            <span className={`pg-estado ${(ESTADO_SOLICITUD[s.estado] || ESTADO_SOLICITUD.pendiente).clase}`}>
                              {(ESTADO_SOLICITUD[s.estado] || ESTADO_SOLICITUD.pendiente).texto}
                            </span>
                          </td>
                          <td className="pg-acciones">
                            <button type="button" className={`${s.estado === "pendiente" ? "btn-primary" : "btn-ghost"} pg-mini`} onClick={() => abrirSolicitud(s)}>
                              {s.estado === "pendiente" ? "Revisar" : "Ver"}
                            </button>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}

              {solicitudes && solicitudes.totalPages > 1 && (
                <div className="pg-paginas">
                  <button type="button" className="btn-ghost pg-mini" disabled={pageSol <= 1} onClick={() => setPageSol(pageSol - 1)}>Anterior</button>
                  <span>Página {pageSol} de {solicitudes.totalPages}</span>
                  <button type="button" className="btn-ghost pg-mini" disabled={pageSol >= solicitudes.totalPages} onClick={() => setPageSol(pageSol + 1)}>Siguiente</button>
                </div>
              )}
            </section>
          </>
        )}
      </main>

      {revisandoSol && (
        <div className="modal-overlay" onClick={(e) => e.target === e.currentTarget && cerrarSolicitud()}>
          <div className="modal-box">
            <h2>Solicitud de arriendo</h2>
            <p className="pg-nota">
              <strong>{revisandoSol.taller?.nombre}</strong> · {mesLargo(revisandoSol.mes_inicio)} · {revisandoSol.meses}{" "}
              {revisandoSol.meses === 1 ? "mes" : "meses"}
            </p>
            <ul className="pg-datos-solicitud">
              <li><b>Nombre:</b> {revisandoSol.nombre} {revisandoSol.apellido}</li>
              <li><b>RUT:</b> {revisandoSol.rut}</li>
              <li><b>Rubro:</b> {revisandoSol.rubro}</li>
              <li><b>Correo:</b> {revisandoSol.email}</li>
              <li><b>Teléfono:</b> {revisandoSol.telefono}</li>
              {revisandoSol.redes && <li><b>Redes o web:</b> {revisandoSol.redes}</li>}
            </ul>
            <p className="pg-nota"><b>¿Por qué quiere arrendar?</b></p>
            <p className="pg-motivo-solicitud">{revisandoSol.descripcion}</p>

            {revisandoSol.estado === "rechazada" && revisandoSol.motivo_rechazo && (
              <p className="pg-nota"><b>Motivo del rechazo:</b> {revisandoSol.motivo_rechazo}</p>
            )}

            {revisandoSol.estado === "pendiente" && rechazandoSol && (
              <div className="modal-field" style={{ marginTop: "1.2rem" }}>
                <label htmlFor="pg-motivo-sol">Motivo del rechazo (lo verá la persona)</label>
                <textarea id="pg-motivo-sol" rows={3} maxLength={300} value={motivoSol} onChange={(e) => setMotivoSol(e.target.value)} />
              </div>
            )}

            <div className="modal-actions" style={{ marginTop: "1.6rem" }}>
              <button type="button" className="btn-ghost" onClick={cerrarSolicitud} disabled={guardando}>Cerrar</button>
              {revisandoSol.estado === "pendiente" && (rechazandoSol ? (
                <button type="button" className="btn-primary" onClick={() => resolverSolicitud("rechazar")} disabled={guardando}>Confirmar rechazo</button>
              ) : (
                <>
                  <button type="button" className="btn-ghost" onClick={() => setRechazandoSol(true)} disabled={guardando}>Rechazar</button>
                  <button type="button" className="btn-primary" onClick={() => resolverSolicitud("aprobar")} disabled={guardando}>Aprobar</button>
                </>
              ))}
            </div>
          </div>
        </div>
      )}

      {revisando && (
        <div className="modal-overlay" onClick={(e) => e.target === e.currentTarget && cerrarRevision()}>
          <div className="modal-box">
            <h2>Revisar comprobante</h2>
            <p className="pg-nota">
              {revisando.usuario.nombre} {revisando.usuario.apellido} · {revisando.concepto} · {revisando.periodo_nombre} ·{" "}
              <strong>{plata(revisando.monto)}</strong>
            </p>
            <button type="button" className="btn-ghost" onClick={() => verArchivo(`/pagos/${revisando.id_pago}/archivo`)}>
              Ver comprobante
            </button>

            {rechazando && (
              <div className="modal-field" style={{ marginTop: "1.2rem" }}>
                <label htmlFor="pg-motivo">Motivo del rechazo</label>
                <textarea id="pg-motivo" rows={3} maxLength={300} value={motivo} onChange={(e) => setMotivo(e.target.value)} />
              </div>
            )}

            <div className="modal-actions" style={{ marginTop: "1.6rem" }}>
              <button type="button" className="btn-ghost" onClick={cerrarRevision} disabled={guardando}>Cerrar</button>
              {rechazando ? (
                <button type="button" className="btn-primary" onClick={() => resolver("rechazar")} disabled={guardando}>Confirmar rechazo</button>
              ) : (
                <>
                  <button type="button" className="btn-ghost" onClick={() => setRechazando(true)} disabled={guardando}>Rechazar</button>
                  <button type="button" className="btn-primary" onClick={() => resolver("aprobar")} disabled={guardando}>Aprobar</button>
                </>
              )}
            </div>
          </div>
        </div>
      )}

      {editando && (
        <div className="modal-overlay" onClick={(e) => e.target === e.currentTarget && !guardando && setEditando(null)}>
          <div className="modal-box">
            <h2>Editar asignación</h2>
            <p className="pg-nota">
              {editando.taller.nombre} · {editando.usuario.nombre} {editando.usuario.apellido}
            </p>
            <form onSubmit={guardarEdicion}>
              <div className="modal-field">
                <label htmlFor="pg-ed-monto">Monto mensual (CLP)</label>
                <input id="pg-ed-monto" type="number" min="1" required value={formEdicion.monto_mensual} onChange={(e) => setFormEdicion({ ...formEdicion, monto_mensual: e.target.value })} />
              </div>
              <div className="modal-field">
                <label htmlFor="pg-ed-dia">Día de vencimiento (1 a 31)</label>
                <input id="pg-ed-dia" type="number" min="1" max="31" required value={formEdicion.dia_vencimiento} onChange={(e) => setFormEdicion({ ...formEdicion, dia_vencimiento: e.target.value })} />
              </div>
              <p className="pg-nota">
                Los cambios se aplican a las cuotas que aún no se han pagado. Los pagos ya hechos o en revisión no se modifican.
              </p>
              <div className="modal-actions">
                <button type="button" className="btn-ghost" onClick={() => setEditando(null)} disabled={guardando}>Cancelar</button>
                <button type="submit" className="btn-primary" disabled={guardando}>{guardando ? "Guardando..." : "Guardar"}</button>
              </div>
            </form>
          </div>
        </div>
      )}

      {asignando && (
        <div className="modal-overlay" onClick={(e) => e.target === e.currentTarget && !guardando && setAsignando(false)}>
          <div className="modal-box">
            <h2>Asignar taller</h2>
            <form onSubmit={guardarAsignacion}>
              <div className="modal-field">
                <label htmlFor="pg-res">Residente</label>
                <select id="pg-res" required value={form.id_usuario} onChange={(e) => setForm({ ...form, id_usuario: e.target.value })}>
                  <option value="">Elige un residente</option>
                  {opciones.residentes.map((r) => (
                    <option key={r.id_usuario} value={r.id_usuario}>{r.nombre} {r.apellido}</option>
                  ))}
                </select>
              </div>
              <div className="modal-field">
                <label htmlFor="pg-tal">Taller</label>
                <select id="pg-tal" required value={form.id_taller} onChange={(e) => cambiarTaller(e.target.value)}>
                  <option value="">Elige un taller</option>
                  {opciones.talleres.map((t) => (
                    <option key={t.id_taller} value={t.id_taller}>
                      {t.nombre}{t.ocupantes.length > 0 ? ` (lo usa${t.ocupantes.length > 1 ? "n" : ""} ${t.ocupantes.length})` : ""}
                    </option>
                  ))}
                </select>
              </div>
              {compartido && (
                <div className="pg-compartido">
                  <p>
                    Este taller ya lo {tallerElegido.ocupantes.length > 1 ? "usan" : "usa"}: <strong>{tallerElegido.ocupantes.join(", ")}</strong>.
                  </p>
                  <label className="pg-check">
                    <input type="checkbox" checked={form.repartir} onChange={(e) => alternarRepartir(e.target.checked)} />
                    <span>
                      Repartir el valor en partes iguales entre {tallerElegido.ocupantes.length + 1} residentes ({plata(parteIgual)} cada uno).
                      Se actualiza lo que pagan los demás.
                    </span>
                  </label>
                </div>
              )}
              <div className="modal-field">
                <label htmlFor="pg-monto">Monto mensual (CLP)</label>
                <input id="pg-monto" type="number" min="1" required readOnly={form.repartir} value={form.monto_mensual} onChange={(e) => setForm({ ...form, monto_mensual: e.target.value })} />
              </div>
              <div className="modal-field">
                <label htmlFor="pg-dia">Día de vencimiento (1 a 31)</label>
                <input id="pg-dia" type="number" min="1" max="31" required value={form.dia_vencimiento} onChange={(e) => setForm({ ...form, dia_vencimiento: e.target.value })} />
              </div>
              <div className="modal-field">
                <label htmlFor="pg-ini">Fecha de inicio</label>
                <input id="pg-ini" type="date" required value={form.fecha_inicio} onChange={(e) => setForm({ ...form, fecha_inicio: e.target.value })} />
                {primerVence(form.fecha_inicio, form.dia_vencimiento) && (
                  <p className="pg-nota">
                    La primera cuota vence el <strong>{primerVence(form.fecha_inicio, form.dia_vencimiento)}</strong>. Desde ahí se cobra
                    una cuota cada mes.
                  </p>
                )}
              </div>
              <div className="modal-actions">
                <button type="button" className="btn-ghost" onClick={() => setAsignando(false)} disabled={guardando}>Cancelar</button>
                <button type="submit" className="btn-primary" disabled={guardando}>{guardando ? "Guardando..." : "Asignar"}</button>
              </div>
            </form>
          </div>
        </div>
      )}

      <Footer />
    </div>
  );
}