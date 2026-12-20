import React, { useCallback, useEffect, useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import Navbar from "../components/Navbar.jsx";
import Footer from "../components/Footer.jsx";
import { ArrowLeft } from "@sketchicon/lucide";
import Icono from "../components/Icono.jsx";
import CarruselImagenes from "../components/CarruselImagenes.jsx";
import { useAuth } from "../context/AuthContext";
import { useAlerta } from "../context/AlertaContext.jsx";
import { getImagenUrl } from "../services/taller.services.js";
import {
  getEvento,
  crearSolicitudExpositor,
  rangoEvento,
  horarioEvento,
  ETIQUETA_ESTADO_EVENTO,
} from "../services/evento.services.js";
import "../styles/Taller.css";
import "../styles/Eventos.css";
import "../styles/TallerDetalle.css";
import "../styles/EventoDetalle.css";

const FORM_VACIO = {
  nombre: "",
  apellido: "",
  email: "",
  telefono: "",
  emprendimiento: "",
  rubro: "",
  redes: "",
  descripcion: "",
};

export default function EventoDetalle() {
  const { id_evento } = useParams();
  const { user } = useAuth();
  const { alerta } = useAlerta();
  const navigate = useNavigate();

  const [evento, setEvento] = useState(null);
  const [error, setError] = useState("");
  const [modal, setModal] = useState(false);
  const [form, setForm] = useState(FORM_VACIO);
  const [enviando, setEnviando] = useState(false);

  const cargar = useCallback(async () => {
    try {
      setEvento(await getEvento(id_evento));
      setError("");
    } catch (err) {
      console.error(err);
      setError(err.response?.status === 404 ? "No encontramos este evento." : "No se pudo cargar el evento.");
    }
  }, [id_evento]);

  useEffect(() => {
    cargar();
  }, [cargar]);

  const esStaff = user?.rol === "Fundador/a" || user?.rol === "Admin";

  const abrirSolicitud = () => {
    setForm({
      ...FORM_VACIO,
      nombre: user?.nombre || "",
      apellido: user?.apellido || "",
      email: user?.email || "",
      telefono: user?.telefono || "",
    });
    setModal(true);
  };

  const cambiar = (e) => setForm((f) => ({ ...f, [e.target.name]: e.target.value }));

  const enviar = async (e) => {
    e.preventDefault();
    setEnviando(true);
    try {
      await crearSolicitudExpositor({ ...form, id_evento: evento.id_evento });
      setModal(false);
      alerta(
        "Recibimos tu solicitud para ser expositor. El equipo la revisará y te avisaremos por notificación y correo.",
        { tipo: "exito" }
      );
    } catch (err) {
      alerta(err.response?.data?.message || "No se pudo enviar la solicitud.", { tipo: "error" });
    } finally {
      setEnviando(false);
    }
  };
  
  const imagenes =
    evento?.estado === "terminado" && evento.galeria.length > 0
      ? evento.galeria.map((i) => getImagenUrl(i.ruta))
      : evento?.imagen
        ? [getImagenUrl(evento.imagen)]
        : [];

  const puedeSolicitar = evento && evento.acepta_expositores && evento.estado !== "terminado";

  return (
    <div className="talleres-page">
      <Navbar />

      <div className="detalle-esquina">
        <button
          type="button"
          className="detalle-volver"
          aria-label="Volver a eventos"
          title="Volver a eventos"
          onClick={() => navigate("/eventos")}
        >
          <Icono icon={ArrowLeft} size={18} />
        </button>
      </div>

      <div className="talleres-wrap detalle-wrap evd-wrap">

        {!evento && !error && <p className="estado-msg">Cargando evento...</p>}
        {error && <p className="estado-msg estado-error">{error}</p>}

        {evento && (
          <article className="taller-card detalle-card evd-card">
            {imagenes.length > 0 ? (
              <CarruselImagenes imagenes={imagenes} alt={evento.titulo} />
            ) : (
              <div className="taller-img detalle-img ev-sin-imagen" role="img" aria-label="Evento sin imagen" />
            )}

            <div className="taller-info detalle-info evd-info">
              <span className={`ev-estado evd-estado ${evento.estado}`}>{ETIQUETA_ESTADO_EVENTO[evento.estado]}</span>
              <h1 className="detalle-titulo">{evento.titulo}</h1>

              {evento.estado === "aplazado" && (
                <div className="evd-aviso">
                  <b>Evento aplazado.</b> {evento.motivo_aplazo}
                  {evento.fecha_anterior && <small>Estaba programado para el {rangoEvento({ ...evento, estado: "proximamente", fecha_inicio: evento.fecha_anterior, fecha_fin: evento.fecha_anterior, multi_dia: false })}.</small>}
                </div>
              )}

              <dl className="evd-datos">
                <div>
                  <dt>Fecha</dt>
                  <dd>{rangoEvento(evento)}</dd>
                </div>
                <div>
                  <dt>Horario</dt>
                  <dd>{horarioEvento(evento)}</dd>
                </div>
                <div>
                  <dt>Lugar</dt>
                  <dd>{evento.lugar}</dd>
                </div>
                <div>
                  <dt>Entrada</dt>
                  <dd>Gratuita</dd>
                </div>
              </dl>

              <p className="evd-desc">{evento.descripcion}</p>

              {evento.participan_residentes && (
                <p className="evd-nota">Participan residentes de Casa Maestra con sus trabajos y productos.</p>
              )}

              {evento.lista_expositores.length > 0 && (
                <section className="evd-expositores">
                  <h2>Expositores confirmados</h2>
                  <ul>
                    {evento.lista_expositores.map((x, i) => (
                      <li key={`${x.emprendimiento}-${i}`}>
                        <b>{x.emprendimiento}</b>
                        <span>{x.rubro}</span>
                        {x.redes && <small>{x.redes}</small>}
                      </li>
                    ))}
                  </ul>
                </section>
              )}

              {puedeSolicitar && !esStaff && (
                <div className="evd-solicitar">
                  <h2>¿Quieres ser expositor?</h2>
                  <p>
                    Envía tu solicitud y el equipo la revisará. Los detalles del stand se coordinan en privado con los
                    fundadores.
                  </p>
                  {user ? (
                    <button type="button" className="create-btn" onClick={abrirSolicitud}>
                      Quiero ser expositor
                    </button>
                  ) : (
                    <Link to="/login" className="create-btn evd-login">
                      Inicia sesión para solicitar
                    </Link>
                  )}
                </div>
              )}

              {esStaff && (
                <Link to="/eventos/gestionar" className="evd-gestionar">
                  Gestionar este evento
                </Link>
              )}
            </div>
          </article>
        )}
      </div>

      {modal && evento && (
        <div className="modal-overlay" onClick={(e) => e.target === e.currentTarget && setModal(false)}>
          <div className="modal-box evd-modal">
            <h2>Solicitud para ser expositor</h2>
            <p className="evd-modal-sub">{evento.titulo}</p>

            <form onSubmit={enviar}>
              <div className="form-row">
                <div className="form-group">
                  <label>Nombre</label>
                  <input name="nombre" value={form.nombre} onChange={cambiar} required />
                </div>
                <div className="form-group">
                  <label>Apellido</label>
                  <input name="apellido" value={form.apellido} onChange={cambiar} required />
                </div>
              </div>

              <div className="form-row">
                <div className="form-group">
                  <label>Correo</label>
                  <input type="email" name="email" value={form.email} onChange={cambiar} required />
                </div>
                <div className="form-group">
                  <label>Teléfono</label>
                  <input name="telefono" value={form.telefono} onChange={cambiar} placeholder="+56 9 1234 5678" required />
                </div>
              </div>

              <div className="form-row">
                <div className="form-group">
                  <label>Emprendimiento</label>
                  <input name="emprendimiento" value={form.emprendimiento} onChange={cambiar} required />
                </div>
                <div className="form-group">
                  <label>Rubro</label>
                  <input name="rubro" value={form.rubro} onChange={cambiar} placeholder="Ej: cerámica, joyería" required />
                </div>
              </div>

              <div className="form-group">
                <label>Redes o sitio web (opcional)</label>
                <input name="redes" value={form.redes} onChange={cambiar} maxLength={150} />
              </div>

              <div className="form-group">
                <label>¿Qué ofrecerás en tu stand?</label>
                <textarea name="descripcion" value={form.descripcion} onChange={cambiar} rows={4} maxLength={800} required />
                <small className="evd-contador">{form.descripcion.length}/800 (mínimo 20)</small>
              </div>

              <p className="evd-modal-aviso">
                El equipo revisará tu solicitud. Si la aprueba, tu emprendimiento aparecerá entre los expositores del
                evento.
              </p>

              <div className="modal-actions">
                <button type="button" className="btn-ghost" onClick={() => setModal(false)}>
                  Cancelar
                </button>
                <button type="submit" className="btn-primary" disabled={enviando}>
                  {enviando ? "Enviando..." : "Enviar solicitud"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      <Footer />
    </div>
  );
}