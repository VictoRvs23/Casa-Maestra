import React, { useCallback, useEffect, useState } from "react";
import { Link, Navigate, useNavigate } from "react-router-dom";
import { ArrowLeft } from "@sketchicon/lucide";
import Icono from "../components/Icono.jsx";
import Navbar from "../components/Navbar.jsx";
import Footer from "../components/Footer.jsx";
import { useAuth } from "../context/AuthContext";
import { useAlerta } from "../context/AlertaContext.jsx";
import { getMisSolicitudesArriendo, cancelarSolicitudArriendo } from "../services/arriendo.services.js";
import "../styles/Taller.css";
import "../styles/TallerDetalle.css";
import "../styles/MisSolicitudes.css";

const mesLargo = (fecha) =>
  new Date(`${String(fecha).slice(0, 7)}-01T12:00:00`).toLocaleDateString("es-CL", { month: "long", year: "numeric" });

const ESTADOS = {
  pendiente: ["En revisión", "pendiente"],
  aprobada: ["Aprobada", "aprobada"],
  rechazada: ["Rechazada", "rechazada"],
  cancelada: ["Cancelada", "cancelada"],
};

export default function Solicitudes() {
  const { user, loading } = useAuth();
  const { alerta, confirmar } = useAlerta();
  const navigate = useNavigate();
  const [solicitudes, setSolicitudes] = useState(null);
  const [error, setError] = useState("");

  const cargar = useCallback(async () => {
    try {
      setSolicitudes(await getMisSolicitudesArriendo());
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
    const ok = await confirmar(`¿Cancelar tu solicitud para ${s.taller?.nombre}?`, { textoConfirmar: "Cancelar solicitud" });
    if (!ok) return;
    try {
      await cancelarSolicitudArriendo(s.id_solicitud);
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
          aria-label="Volver a talleres"
          title="Volver a talleres"
          onClick={() => navigate("/talleres")}
        >
          <Icono icon={ArrowLeft} size={18} />
        </button>
      </div>

      <div className="talleres-hero">
        <h1>Mis solicitudes</h1>
        <p>Revisa el estado de tus solicitudes de arriendo.</p>
      </div>

      <main className="ms-main">
        {!solicitudes && !error && <p className="ms-msg">Cargando tus solicitudes...</p>}
        {error && <p className="ms-msg ms-error">{error}</p>}
        {solicitudes && solicitudes.length === 0 && (
          <p className="ms-msg">Todavía no has enviado ninguna solicitud de arriendo.</p>
        )}

        {solicitudes && solicitudes.length > 0 && (
          <ul className="ms-lista">
            {solicitudes.map((s) => {
              const [texto, clase] = ESTADOS[s.estado] || ESTADOS.pendiente;
              return (
                <li key={s.id_solicitud} className="ms-item">
                  <div className="ms-cabecera">
                    <div>
                      <h2>{s.taller?.nombre}</h2>
                      <p>
                        Desde {mesLargo(s.mes_inicio)} · {s.meses} {s.meses === 1 ? "mes" : "meses"}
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
                      Tu arriendo quedó confirmado. Revisa tus cuotas en <Link to="/pagos">Pagos</Link>.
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