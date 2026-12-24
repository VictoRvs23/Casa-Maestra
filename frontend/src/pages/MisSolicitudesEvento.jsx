import React, { useCallback, useEffect, useState } from "react";
import { Link, Navigate, useNavigate } from "react-router-dom";
import { ArrowLeft } from "@sketchicon/lucide";
import Icono from "../components/Icono.jsx";
import Navbar from "../components/Navbar.jsx";
import Footer from "../components/Footer.jsx";
import { useAuth } from "../context/AuthContext";
import { useAlerta } from "../context/AlertaContext.jsx";
import { getMisSolicitudesExpositor, cancelarSolicitudExpositor } from "../services/evento.services.js";
import "../styles/Taller.css";
import "../styles/TallerDetalle.css";
import "../styles/MisSolicitudes.css";

const ESTADOS = {
  pendiente: ["En revisión", "pendiente"],
  aprobada: ["Aprobada", "aprobada"],
  rechazada: ["Rechazada", "rechazada"],
  cancelada: ["Cancelada", "cancelada"],
};

export default function MisSolicitudesEvento() {
  const { user, loading } = useAuth();
  const { alerta, confirmar } = useAlerta();
  const navigate = useNavigate();
  const [solicitudes, setSolicitudes] = useState(null);
  const [error, setError] = useState("");

  const cargar = useCallback(async () => {
    try {
      setSolicitudes(await getMisSolicitudesExpositor());
      setError("");
    } catch (err) {
      console.error(err);
      setError(err.response?.data?.message || "No se pudieron cargar tus solicitudes.");
    }
  }, []);

  useEffect(() => {
    if (user) cargar();
  }, [user, cargar]);

  const cancelar = async (s) => {
    const ok = await confirmar(`¿Cancelar tu solicitud para ${s.evento.titulo}?`, { textoConfirmar: "Cancelar solicitud" });
    if (!ok) return;
    try {
      await cancelarSolicitudExpositor(s.id_solicitud);
      alerta("Solicitud cancelada.", { tipo: "exito" });
      cargar();
    } catch (err) {
      alerta(err.response?.data?.message || "No se pudo cancelar la solicitud.", { tipo: "error" });
    }
  };

  if (loading) return null;
  if (!user) return <Navigate to="/login" replace />;

  return (
    <div className="talleres-page ms-page">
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

      <div className="talleres-hero">
        <h1>Mis solicitudes</h1>
        <p>Revisa el estado de tus solicitudes para ser expositor.</p>
      </div>

      <main className="ms-main">
        {!solicitudes && !error && <p className="ms-msg">Cargando tus solicitudes...</p>}
        {error && <p className="ms-msg ms-error">{error}</p>}
        {solicitudes && solicitudes.length === 0 && (
          <p className="ms-msg">Todavía no has enviado ninguna solicitud como expositor.</p>
        )}

        {solicitudes && solicitudes.length > 0 && (
          <ul className="ms-lista">
            {solicitudes.map((s) => {
              const [texto, clase] = ESTADOS[s.estado] || ESTADOS.pendiente;
              return (
                <li key={s.id_solicitud} className="ms-item">
                  <div className="ms-cabecera">
                    <div>
                      <h2>{s.evento.titulo}</h2>
                      <p>
                        <Link to={`/eventos/${s.evento.id_evento}`}>Ver evento</Link>
                      </p>
                    </div>
                    <span className={`ms-estado ${clase}`}>{texto}</span>
                  </div>

                  <dl className="ms-datos">
                    <div>
                      <dt>Enviada</dt>
                      <dd>{new Date(s.created_at).toLocaleDateString("es-CL")}</dd>
                    </div>
                    <div>
                      <dt>Emprendimiento</dt>
                      <dd>{s.emprendimiento}</dd>
                    </div>
                    <div>
                      <dt>Rubro</dt>
                      <dd>{s.rubro}</dd>
                    </div>
                    {s.revisada_en && (
                      <div>
                        <dt>Respondida</dt>
                        <dd>{new Date(s.revisada_en).toLocaleDateString("es-CL")}</dd>
                      </div>
                    )}
                  </dl>

                  <p className="ms-descripcion">{s.descripcion}</p>

                  {s.estado === "rechazada" && s.motivo_rechazo && (
                    <p className="ms-motivo">
                      <b>Motivo del rechazo:</b> {s.motivo_rechazo}
                    </p>
                  )}
                  {s.estado === "aprobada" && (
                    <p className="ms-aprobada">
                      Quedaste como expositor. Los fundadores te contactarán para coordinar los detalles del stand.
                    </p>
                  )}
                  {s.estado === "pendiente" && (
                    <div className="ms-acciones">
                      <button type="button" className="btn-ghost" onClick={() => cancelar(s)}>
                        Cancelar solicitud
                      </button>
                    </div>
                  )}
                </li>
              );
            })}
          </ul>
        )}
      </main>

      <Footer />
    </div>
  );
}