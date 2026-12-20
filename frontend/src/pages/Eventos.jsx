import React, { useCallback, useEffect, useMemo, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import Navbar from "../components/Navbar.jsx";
import Footer from "../components/Footer.jsx";
import { useAuth } from "../context/AuthContext";
import { getImagenUrl } from "../services/taller.services.js";
import {
  getEventos,
  getMisSolicitudesExpositor,
  diaMesEvento,
  rangoEvento,
  horarioEvento,
  ETIQUETA_ESTADO_EVENTO,
} from "../services/evento.services.js";
import "../styles/Taller.css";
import "../styles/Eventos.css";

const FILTROS = [
  { id: "todos", label: "Todos" },
  { id: "proximamente", label: "Próximamente" },
  { id: "aplazado", label: "Aplazado" },
  { id: "terminado", label: "Terminado" },
];

const VACIO = {
  todos: "Aún no hay eventos publicados.",
  proximamente: "No hay eventos próximos por ahora.",
  aplazado: "No hay eventos aplazados.",
  terminado: "Todavía no hay eventos terminados.",
};

const resumen = (texto, largo = 150) => (texto.length > largo ? `${texto.slice(0, largo).trim()}...` : texto);

function Imagen({ evento, className }) {
  return (
    <div
      className={`${className} ${evento.imagen ? "" : "ev-sin-imagen"}`}
      style={evento.imagen ? { backgroundImage: `url(${getImagenUrl(evento.imagen)})` } : undefined}
      role="img"
      aria-label={evento.imagen ? `Afiche de ${evento.titulo}` : "Evento sin imagen"}
    >
      <span className={`ev-estado ${evento.estado}`}>{ETIQUETA_ESTADO_EVENTO[evento.estado]}</span>
    </div>
  );
}

export default function Eventos() {
  const { user } = useAuth();
  const navigate = useNavigate();
  const esStaff = user?.rol === "Fundador/a" || user?.rol === "Admin";

  const [eventos, setEventos] = useState([]);
  const [cargando, setCargando] = useState(true);
  const [error, setError] = useState(null);
  const [filtro, setFiltro] = useState("todos");
  const [tieneSolicitudes, setTieneSolicitudes] = useState(false);

  const cargar = useCallback(async () => {
    try {
      setEventos(await getEventos());
      setError(null);
    } catch (err) {
      console.error(err);
      setError("No se pudieron cargar los eventos.");
    } finally {
      setCargando(false);
    }
  }, []);

  useEffect(() => {
    cargar();
  }, [cargar]);

  useEffect(() => {
    if (!user || esStaff) return;
    getMisSolicitudesExpositor()
      .then((lista) => setTieneSolicitudes(lista.length > 0))
      .catch((err) => console.error(err));
  }, [user, esStaff]);

  const cuentas = useMemo(() => {
    const c = { todos: eventos.length, proximamente: 0, aplazado: 0, terminado: 0 };
    eventos.forEach((e) => {
      c[e.estado] += 1;
    });
    return c;
  }, [eventos]);

  const visibles = filtro === "todos" ? eventos : eventos.filter((e) => e.estado === filtro);
  const destacado = filtro === "todos" || filtro === "proximamente" ? visibles.find((e) => e.estado === "proximamente") : null;
  const resto = visibles.filter((e) => e !== destacado);

  const abrir = (e) => navigate(`/eventos/${e.id_evento}`);

  return (
    <div className="talleres-page">
      <Navbar />

      <div className="talleres-hero">
        <h1>Eventos</h1>
        <p>
          Ferias y jornadas de puertas abiertas: conoce a residentes y expositores, y descubre los emprendimientos que
          llegan con sus stands. La entrada es gratuita.
        </p>
      </div>

      <div className="talleres-wrap">
        {(esStaff || tieneSolicitudes) && (
          <div className="talleres-filters ev-acciones">
            {esStaff && (
              <button type="button" className="create-btn ev-btn" onClick={() => navigate("/eventos/gestionar")}>
                Gestionar eventos
              </button>
            )}
            {tieneSolicitudes && (
              <button type="button" className="create-btn ev-btn" onClick={() => navigate("/eventos/solicitudes")}>
                Mis solicitudes
              </button>
            )}
          </div>
        )}

        <div className="ev-filtros" role="tablist" aria-label="Filtrar eventos">
          {FILTROS.map((f) => (
            <button
              type="button"
              key={f.id}
              role="tab"
              aria-selected={filtro === f.id}
              className={`ev-filtro ${filtro === f.id ? "activo" : ""}`}
              onClick={() => setFiltro(f.id)}
            >
              {f.label}
              <span>{cuentas[f.id]}</span>
            </button>
          ))}
        </div>

        {cargando && <p className="estado-msg">Cargando eventos...</p>}
        {!cargando && error && <p className="estado-msg estado-error">{error}</p>}
        {!cargando && !error && visibles.length === 0 && <p className="estado-msg">{VACIO[filtro]}</p>}

        {destacado && (
          <article
            className="ev-destacado taller-card"
            role="link"
            tabIndex={0}
            aria-label={`Ver detalles de ${destacado.titulo}`}
            onClick={() => abrir(destacado)}
            onKeyDown={(e) => {
              if (e.key === "Enter" || e.key === " ") {
                e.preventDefault();
                abrir(destacado);
              }
            }}
          >
            <Imagen evento={destacado} className="ev-destacado-img" />
            <div className="ev-destacado-info">
              <small className="ev-etiqueta">Próximo evento</small>
              <h2>{destacado.titulo}</h2>
              <p className="ev-fecha">
                {rangoEvento(destacado)} · {horarioEvento(destacado)}
              </p>
              <p className="ev-desc">{resumen(destacado.descripcion, 260)}</p>
              <span className="ev-ver">Ver detalles</span>
            </div>
          </article>
        )}

        <div className="ev-grid">
          {resto.map((e) => {
            const f = diaMesEvento(e.fecha_inicio);
            return (
              <article
                className="ev-card taller-card"
                key={e.id_evento}
                role="link"
                tabIndex={0}
                aria-label={`Ver detalles de ${e.titulo}`}
                onClick={() => abrir(e)}
                onKeyDown={(ev) => {
                  if (ev.key === "Enter" || ev.key === " ") {
                    ev.preventDefault();
                    abrir(e);
                  }
                }}
              >
                <Imagen evento={e} className="ev-card-img" />
                <div className="ev-card-info">
                  <div className="ev-card-cabecera">
                    {e.estado !== "aplazado" && (
                      <div className="ev-fecha-chip" aria-hidden="true">
                        <b>{f.dia}</b>
                        <span>{f.mes}</span>
                      </div>
                    )}
                    <div>
                      <h3>{e.titulo}</h3>
                      <p className="ev-fecha">{rangoEvento(e)}</p>
                    </div>
                  </div>
                  <p className="ev-desc">{resumen(e.descripcion)}</p>
                  <span className="ev-ver">Ver detalles</span>
                </div>
              </article>
            );
          })}
        </div>

        <p className="ev-nota">
          ¿Tienes un emprendimiento? Entra a un evento próximo y envía tu solicitud para ser expositor.{" "}
          {!user && <Link to="/login">Inicia sesión</Link>}
        </p>
      </div>

      <Footer />
    </div>
  );
}