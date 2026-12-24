import React, { useCallback, useEffect, useMemo, useState } from "react";
import { Navigate, useNavigate, useSearchParams } from "react-router-dom";
import { ArrowLeft } from "@sketchicon/lucide";
import Icono from "../components/Icono.jsx";
import Navbar from "../components/Navbar.jsx";
import Footer from "../components/Footer.jsx";
import GaleriaEvento from "../components/GaleriaEvento.jsx";
import { useAuth } from "../context/AuthContext";
import { useAlerta } from "../context/AlertaContext.jsx";
import useRecorteImagen from "../hooks/useRecorteImagen.jsx";
import useVolver from "../hooks/useVolver.js";
import { getImagenUrl } from "../services/taller.services.js";
import {
  getEventos,
  crearEvento,
  actualizarEvento,
  eliminarEvento,
  getGaleriaEvento,
  subirFotoEvento,
  eliminarFotoEvento,
  getSolicitudesExpositor,
  resolverSolicitudExpositor,
  rangoEvento,
  ETIQUETA_ESTADO_EVENTO,
} from "../services/evento.services.js";
import "../styles/Taller.css";
import "../styles/TallerDetalle.css";
import "../styles/Eventos.css";
import "../styles/EventosAdmin.css";

const API_GALERIA = {
  listar: getGaleriaEvento,
  subir: subirFotoEvento,
  eliminar: eliminarFotoEvento,
};

const FORM_VACIO = {
  titulo: "",
  descripcion: "",
  fecha_inicio: "",
  fecha_fin: "",
  hora_inicio: "10:00",
  hora_fin: "18:00",
  lugar: "Casa Maestra, Mac Iver 1668, Concepción",
  estado: "proximamente",
  motivo_aplazo: "",
  participan_residentes: true,
  acepta_expositores: true,
  avisar: true,
};

const ESTADOS_SOLICITUD = [
  { id: "pendiente", label: "Pendientes" },
  { id: "aprobada", label: "Aprobadas" },
  { id: "rechazada", label: "Rechazadas" },
  { id: "todas", label: "Todas" },
];

export default function EventosAdmin() {
  const { user, loading } = useAuth();
  const { alerta, confirmar } = useAlerta();
  const { recortar, modalRecorte } = useRecorteImagen();
  const [params, setParams] = useSearchParams();
  const navigate = useNavigate();
  const { destino, etiqueta, state: estadoRuta } = useVolver("/eventos");

  const esStaff = user?.rol === "Fundador/a" || user?.rol === "Admin";
  const pestana = params.get("pestana") === "solicitudes" ? "solicitudes" : "eventos";

  const [eventos, setEventos] = useState([]);
  const [cargando, setCargando] = useState(true);

  const [modal, setModal] = useState(false);
  const [editando, setEditando] = useState(null);
  const [form, setForm] = useState(FORM_VACIO);
  const [afiche, setAfiche] = useState(null);
  const [guardando, setGuardando] = useState(false);

  const [estadoSol, setEstadoSol] = useState("pendiente");
  const [solicitudes, setSolicitudes] = useState(null);
  const [cuentas, setCuentas] = useState({});
  const [revisando, setRevisando] = useState(null);
  const [motivo, setMotivo] = useState("");

  const cargarEventos = useCallback(async () => {
    try {
      setEventos(await getEventos());
    } catch (err) {
      console.error(err);
      alerta("No se pudieron cargar los eventos.", { tipo: "error" });
    } finally {
      setCargando(false);
    }
  }, [alerta]);

  const cargarSolicitudes = useCallback(async () => {
    try {
      const data = await getSolicitudesExpositor({ estado: estadoSol, limit: 50 });
      setSolicitudes(data.solicitudes);
      setCuentas(data.cuentas);
    } catch (err) {
      console.error(err);
      alerta("No se pudieron cargar las solicitudes.", { tipo: "error" });
    }
  }, [estadoSol, alerta]);

  useEffect(() => {
    if (esStaff) cargarEventos();
  }, [esStaff, cargarEventos]);

  useEffect(() => {
    if (esStaff && pestana === "solicitudes") cargarSolicitudes();
  }, [esStaff, pestana, cargarSolicitudes]);

  const previa = useMemo(() => (afiche ? URL.createObjectURL(afiche) : null), [afiche]);

  if (loading) return null;
  if (!esStaff) return <Navigate to="/eventos" replace />;

  const cambiarPestana = (p) => setParams(p === "solicitudes" ? { pestana: "solicitudes" } : {}, { state: estadoRuta });

  const abrirCrear = () => {
    setEditando(null);
    setForm(FORM_VACIO);
    setAfiche(null);
    setModal(true);
  };

  const abrirEditar = (e) => {
    setEditando(e);
    setForm({
      titulo: e.titulo,
      descripcion: e.descripcion,
      fecha_inicio: e.fecha_inicio,
      fecha_fin: e.multi_dia ? e.fecha_fin : "",
      hora_inicio: e.hora_inicio,
      hora_fin: e.hora_fin,
      lugar: e.lugar,
      estado: e.estado_guardado,
      motivo_aplazo: e.motivo_aplazo || "",
      participan_residentes: e.participan_residentes,
      acepta_expositores: e.acepta_expositores,
      avisar: false,
    });
    setAfiche(null);
    setModal(true);
  };

  const cambiar = (e) => {
    const { name, value, type, checked } = e.target;
    setForm((f) => ({ ...f, [name]: type === "checkbox" ? checked : value }));
  };

  const elegirAfiche = async (e) => {
    const archivo = e.target.files[0];
    e.target.value = "";
    if (!archivo) return;
    const recortada = await recortar(archivo, { aspect: 4 / 3, anchoSalida: 1200, titulo: "Ajusta el afiche" });
    if (recortada) setAfiche(recortada);
  };

  const guardar = async (e) => {
    e.preventDefault();
    const datos = new FormData();
    Object.entries(form).forEach(([k, v]) => {
      if (k === "motivo_aplazo" && form.estado !== "aplazado") return;
      datos.append(k, v);
    });
    if (afiche) datos.append("imagen", afiche);

    setGuardando(true);
    try {
      if (editando) await actualizarEvento(editando.id_evento, datos);
      else await crearEvento(datos);
      setModal(false);
      cargarEventos();
      alerta(editando ? "El evento se actualizó." : "El evento se creó.", { tipo: "exito" });
    } catch (err) {
      alerta(err.response?.data?.message || "No se pudo guardar el evento.", { tipo: "error" });
    } finally {
      setGuardando(false);
    }
  };

  const eliminar = async (ev) => {
    const ok = await confirmar(
      `¿Eliminar "${ev.titulo}"? Se borrarán también su afiche, su galería y sus solicitudes de expositores. Si solo cambió la fecha, es mejor marcarlo como Aplazado.`,
      { textoConfirmar: "Eliminar" }
    );
    if (!ok) return;
    try {
      await eliminarEvento(ev.id_evento);
      cargarEventos();
      alerta("El evento se eliminó.", { tipo: "exito" });
    } catch (err) {
      alerta(err.response?.data?.message || "No se pudo eliminar el evento.", { tipo: "error" });
    }
  };

  const resolver = async (accion) => {
    try {
      await resolverSolicitudExpositor(revisando.id_solicitud, { accion, motivo: accion === "rechazar" ? motivo : undefined });
      alerta(accion === "aprobar" ? "Solicitud aprobada." : "Solicitud rechazada.", { tipo: "exito" });
      setRevisando(null);
      setMotivo("");
      cargarSolicitudes();
      cargarEventos();
    } catch (err) {
      alerta(err.response?.data?.message || "No se pudo responder la solicitud.", { tipo: "error" });
    }
  };

  return (
    <div className="talleres-page">
      <Navbar />

      <div className="detalle-esquina">
        <button
          type="button"
          className="detalle-volver"
          aria-label={etiqueta || "Volver a eventos"}
          title={etiqueta || "Volver a eventos"}
          onClick={() => navigate(destino)}
        >
          <Icono icon={ArrowLeft} size={18} />
        </button>
      </div>

      <div className="talleres-hero">
        <h1>Gestionar eventos</h1>
        <p>Crea eventos, súbeles el afiche, agrega fotos cuando terminen y responde las solicitudes de expositores.</p>
      </div>

      <div className="talleres-wrap">
        <div className="ev-filtros" role="tablist">
          <button type="button" role="tab" aria-selected={pestana === "eventos"} className={`ev-filtro ${pestana === "eventos" ? "activo" : ""}`} onClick={() => cambiarPestana("eventos")}>
            Eventos <span>{eventos.length}</span>
          </button>
          <button type="button" role="tab" aria-selected={pestana === "solicitudes"} className={`ev-filtro ${pestana === "solicitudes" ? "activo" : ""}`} onClick={() => cambiarPestana("solicitudes")}>
            Solicitudes de expositores
          </button>
        </div>

        {pestana === "eventos" && (
          <>
            <div className="evg-barra talleres-filters">
              <button type="button" className="create-btn ev-btn" onClick={abrirCrear}>
                + Crear evento
              </button>
            </div>

            {cargando && <p className="estado-msg">Cargando eventos...</p>}
            {!cargando && eventos.length === 0 && <p className="estado-msg">Todavía no hay eventos creados.</p>}

            {eventos.length > 0 && (
              <div className="evg-tabla-wrap">
                <table className="evg-tabla">
                  <colgroup>
                    <col style={{ width: "24%" }} />
                    <col style={{ width: "26%" }} />
                    <col style={{ width: "16%" }} />
                    <col style={{ width: "12%" }} />
                    <col style={{ width: "22%" }} />
                  </colgroup>
                  <thead>
                    <tr>
                      <th>Evento</th>
                      <th>Fecha</th>
                      <th>Estado</th>
                      <th>Expositores</th>
                      <th>Acciones</th>
                    </tr>
                  </thead>
                  <tbody>
                    {eventos.map((ev) => (
                      <tr key={ev.id_evento}>
                        <td className="evg-nombre">{ev.titulo}</td>
                        <td>{rangoEvento(ev)}</td>
                        <td>
                          <span className={`evg-estado ${ev.estado}`}>{ETIQUETA_ESTADO_EVENTO[ev.estado]}</span>
                        </td>
                        <td>{ev.acepta_expositores ? ev.expositores : "No recibe"}</td>
                        <td>
                          <div className="evg-acciones evg-acciones-fila">
                            <button type="button" className="btn-ghost evg-mini" onClick={() => abrirEditar(ev)}>
                              Editar
                            </button>
                            <button type="button" className="btn-ghost evg-mini evg-peligro" onClick={() => eliminar(ev)}>
                              Eliminar
                            </button>
                          </div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </>
        )}

        {pestana === "solicitudes" && (
          <>
            <div className="ev-filtros">
              {ESTADOS_SOLICITUD.map((f) => (
                <button type="button" key={f.id} className={`ev-filtro ${estadoSol === f.id ? "activo" : ""}`} onClick={() => setEstadoSol(f.id)}>
                  {f.label}
                  {cuentas[f.id] !== undefined && <span>{cuentas[f.id]}</span>}
                </button>
              ))}
            </div>

            {!solicitudes && <p className="estado-msg">Cargando solicitudes...</p>}
            {solicitudes && solicitudes.length === 0 && <p className="estado-msg">No hay solicitudes en esta categoría.</p>}

            {solicitudes && solicitudes.length > 0 && (
              <ul className="evg-solicitudes">
                {solicitudes.map((s) => (
                  <li key={s.id_solicitud} className="evg-solicitud taller-card">
                    <div className="evg-sol-cabecera">
                      <div>
                        <b>{s.emprendimiento}</b>
                        <span>
                          {s.nombre} {s.apellido} · {s.rubro}
                        </span>
                      </div>
                      <span className={`evg-estado ${s.estado}`}>{s.estado}</span>
                    </div>
                    <p className="evg-sol-evento">Evento: {s.evento?.titulo}</p>
                    <p>{s.descripcion}</p>
                    <small>
                      {s.email} · {s.telefono}
                      {s.redes ? ` · ${s.redes}` : ""}
                    </small>
                    {s.estado === "rechazada" && s.motivo_rechazo && <small>Motivo: {s.motivo_rechazo}</small>}
                    {s.estado === "pendiente" && (
                      <div className="evg-acciones">
                        <button type="button" className="btn-primary" onClick={() => { setRevisando(s); setMotivo(""); }}>
                          Revisar
                        </button>
                      </div>
                    )}
                  </li>
                ))}
              </ul>
            )}
          </>
        )}
      </div>

      {modal && (
        <div className="modal-overlay" onClick={(e) => e.target === e.currentTarget && setModal(false)}>
          <div className="modal-box evg-modal">
            <h2>{editando ? "Editar evento" : "Crear evento"}</h2>
            <form onSubmit={guardar}>
              <div className="form-group">
                <label>Título</label>
                <input name="titulo" value={form.titulo} onChange={cambiar} maxLength={120} required />
              </div>

              <div className="form-group">
                <label>Descripción</label>
                <textarea name="descripcion" value={form.descripcion} onChange={cambiar} rows={4} maxLength={2000} required />
              </div>

              <div className="form-row">
                <div className="form-group">
                  <label>Fecha de inicio</label>
                  <input type="date" name="fecha_inicio" value={form.fecha_inicio} onChange={cambiar} required />
                </div>
                <div className="form-group">
                  <label>Fecha de término (si dura más de un día)</label>
                  <input type="date" name="fecha_fin" min={form.fecha_inicio} value={form.fecha_fin} onChange={cambiar} />
                </div>
              </div>

              <div className="form-row">
                <div className="form-group">
                  <label>Hora de inicio</label>
                  <input type="time" name="hora_inicio" value={form.hora_inicio} onChange={cambiar} required />
                </div>
                <div className="form-group">
                  <label>Hora de término</label>
                  <input type="time" name="hora_fin" value={form.hora_fin} onChange={cambiar} required />
                </div>
              </div>

              <div className="form-row">
                <div className="form-group">
                  <label>Lugar</label>
                  <input name="lugar" value={form.lugar} onChange={cambiar} maxLength={120} required />
                </div>
                {editando && (
                  <div className="form-group">
                    <label>Estado</label>
                    <select name="estado" value={form.estado} onChange={cambiar}>
                      <option value="proximamente">Próximamente</option>
                      <option value="aplazado">Aplazado</option>
                      <option value="terminado">Terminado</option>
                    </select>
                  </div>
                )}
              </div>

              {form.estado === "aplazado" && (
                <div className="form-group">
                  <label>Motivo del aplazamiento</label>
                  <input name="motivo_aplazo" value={form.motivo_aplazo} onChange={cambiar} maxLength={300} required />
                  <small className="evg-ayuda">Se mostrará como "Nueva fecha por confirmar" hasta que lo vuelvas a marcar como Próximamente con la nueva fecha.</small>
                </div>
              )}

              <div className="form-group">
                <label>Afiche (opcional)</label>
                <div className="file-upload-container">
                  <label className="custom-file-upload">
                    Subir afiche
                    <input type="file" accept="image/jpeg,image/png,image/webp" onChange={elegirAfiche} style={{ display: "none" }} />
                  </label>
                  <span className="file-upload-name">{afiche ? afiche.name : editando?.imagen ? "Ya tiene afiche (sube otro para reemplazarlo)" : "Ningún archivo seleccionado"}</span>
                </div>
                {(previa || editando?.imagen) && (
                  <div className="evg-previa" style={{ backgroundImage: `url(${previa || getImagenUrl(editando.imagen)})` }} role="img" aria-label="Vista previa del afiche" />
                )}
              </div>

              {editando && editando.estado === "terminado" && (
                <GaleriaEvento idEvento={editando.id_evento} recortar={recortar} api={API_GALERIA} />
              )}
              {editando && editando.estado !== "terminado" && (
                <p className="galeria-nota">La galería de fotos se habilita cuando el evento ya terminó. Guarda el estado Terminado y vuelve a editarlo.</p>
              )}

              <label className="checkbox-row">
                <input type="checkbox" name="participan_residentes" checked={form.participan_residentes} onChange={cambiar} />
                Participan residentes de Casa Maestra
              </label>
              <label className="checkbox-row">
                <input type="checkbox" name="acepta_expositores" checked={form.acepta_expositores} onChange={cambiar} />
                Recibir solicitudes de expositores
              </label>
              <label className="checkbox-row">
                <input type="checkbox" name="avisar" checked={form.avisar} onChange={cambiar} />
                Enviar correo al guardar (a todos los usuarios, excepto Admin y Fundadores)
              </label>

              <div className="modal-actions">
                <button type="button" className="btn-ghost" onClick={() => setModal(false)}>
                  Cancelar
                </button>
                <button type="submit" className="btn-primary" disabled={guardando}>
                  {guardando ? "Guardando..." : "Guardar"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {revisando && (
        <div className="modal-overlay" onClick={(e) => e.target === e.currentTarget && setRevisando(null)}>
          <div className="modal-box evg-modal">
            <h2>Solicitud de {revisando.emprendimiento}</h2>
            <p className="evg-sol-evento">Evento: {revisando.evento?.titulo}</p>
            <p>
              {revisando.nombre} {revisando.apellido} · {revisando.rubro}
            </p>
            <p>{revisando.descripcion}</p>
            <small>
              {revisando.email} · {revisando.telefono}
              {revisando.redes ? ` · ${revisando.redes}` : ""}
            </small>

            <div className="form-group evg-motivo">
              <label>Motivo (solo si la rechazas)</label>
              <input value={motivo} onChange={(e) => setMotivo(e.target.value)} maxLength={300} />
            </div>

            <div className="modal-actions">
              <button type="button" className="btn-ghost" onClick={() => setRevisando(null)}>
                Cerrar
              </button>
              <button type="button" className="btn-ghost evg-peligro" onClick={() => resolver("rechazar")} disabled={motivo.trim().length < 3}>
                Rechazar
              </button>
              <button type="button" className="btn-primary" onClick={() => resolver("aprobar")}>
                Aprobar
              </button>
            </div>
          </div>
        </div>
      )}

      {modalRecorte}
      <Footer />
    </div>
  );
}