import React, { useCallback, useEffect, useState } from "react";
import { Navigate, useNavigate } from "react-router-dom";
import { ArrowLeft } from "@sketchicon/lucide";
import Icono from "../components/Icono.jsx";
import Navbar from "../components/Navbar.jsx";
import Footer from "../components/Footer.jsx";
import { useAuth } from "../context/AuthContext";
import { useAlerta } from "../context/AlertaContext.jsx";
import {
  TIPOS_ACTIVIDAD,
  PERIODOS_ACTIVIDAD,
  ETIQUETA_TIPO,
  getActividad,
  exportarActividad,
  formatearFechaHora,
} from "../services/dashboard.services.js";
import "../styles/Taller.css";
import "../styles/TallerDetalle.css";
import "../styles/Dashboard.css";

const POR_PAGINA = 10;

export default function DashboardActividad() {
  const { user, loading } = useAuth();
  const { alerta } = useAlerta();
  const navigate = useNavigate();
  const esStaff = user?.rol === "Fundador/a" || user?.rol === "Admin";

  const [tipo, setTipo] = useState("");
  const [dias, setDias] = useState("");
  const [busquedaInput, setBusquedaInput] = useState("");
  const [busqueda, setBusqueda] = useState("");
  const [page, setPage] = useState(1);
  const [resultado, setResultado] = useState({ registros: [], total: 0, totalPages: 1 });
  const [cargando, setCargando] = useState(true);
  const [error, setError] = useState("");
  const [exportando, setExportando] = useState(false);

  const cargar = useCallback(async () => {
    setCargando(true);
    try {
      setResultado(await getActividad({ tipo, busqueda, dias, page, limit: POR_PAGINA }));
      setError("");
    } catch (err) {
      setError(err.response?.data?.message || "No se pudo cargar el registro.");
    } finally {
      setCargando(false);
    }
  }, [tipo, busqueda, dias, page]);

  useEffect(() => {
    if (esStaff) cargar();
  }, [esStaff, cargar]);

  const cambiarTipo = (id) => {
    setTipo(id);
    setPage(1);
  };

  const buscar = (e) => {
    e.preventDefault();
    setBusqueda(busquedaInput.trim());
    setPage(1);
  };

  const exportar = async () => {
    setExportando(true);
    try {
      await exportarActividad({ tipo, busqueda, dias });
    } catch (err) {
      alerta("No se pudo exportar el registro.", { tipo: "error" });
    } finally {
      setExportando(false);
    }
  };

  if (loading) return null;
  if (!esStaff) return <Navigate to="/" replace />;

  const { registros, total, totalPages } = resultado;
  const desde = total === 0 ? 0 : (page - 1) * POR_PAGINA + 1;
  const hasta = Math.min(page * POR_PAGINA, total);

  return (
    <div className="talleres-page">
      <Navbar />

      <div className="detalle-esquina">
        <button
          type="button"
          className="detalle-volver"
          aria-label="Volver al dashboard"
          title="Volver al dashboard"
          onClick={() => navigate("/dashboard")}
        >
          <Icono icon={ArrowLeft} size={18} />
        </button>
      </div>

      <div className="talleres-hero">
        <h1>Registro de actividad</h1>
        <p>Quién hizo qué y cuándo. Se conserva por 90 días.</p>
      </div>

      <div className="talleres-wrap db-wrap">
        <div className="db-tabs" role="tablist" aria-label="Tipo de actividad">
          {TIPOS_ACTIVIDAD.map((t) => (
            <button
              key={t.id || "todo"}
              type="button"
              role="tab"
              aria-selected={tipo === t.id}
              className={`db-tab ${tipo === t.id ? "activo" : ""}`}
              onClick={() => cambiarTipo(t.id)}
            >
              {t.label}
            </button>
          ))}
        </div>

        <form className="db-filtros" onSubmit={buscar}>
          <input
            type="text"
            className="db-buscar"
            placeholder="Buscar por persona o descripción"
            aria-label="Buscar por persona o descripción"
            maxLength={100}
            value={busquedaInput}
            onChange={(e) => setBusquedaInput(e.target.value)}
          />
          <select
            className="db-select"
            aria-label="Período"
            value={dias}
            onChange={(e) => {
              setDias(e.target.value);
              setPage(1);
            }}
          >
            {PERIODOS_ACTIVIDAD.map((p) => (
              <option key={p.id || "todo"} value={p.id}>{p.label}</option>
            ))}
          </select>
          <button type="submit" className="create-btn db-btn">Buscar</button>
          <button type="button" className="btn-ghost db-btn" onClick={exportar} disabled={exportando || total === 0}>
            {exportando ? "Exportando..." : "Exportar a Excel"}
          </button>
        </form>

        <div className="db-tabla-wrap">
          <table className="db-tabla">
            <colgroup>
              <col style={{ width: "150px" }} />
              <col style={{ width: "210px" }} />
              <col style={{ width: "120px" }} />
              <col />
              <col style={{ width: "120px" }} />
            </colgroup>
            <thead>
              <tr>
                <th>Cuándo</th>
                <th>Persona</th>
                <th>Tipo</th>
                <th>Qué pasó</th>
                <th>IP</th>
              </tr>
            </thead>
            <tbody>
              {registros.map((r) => (
                <tr key={r.id_registro}>
                  <td>{formatearFechaHora(r.created_at)}</td>
                  <td>
                    <strong>{r.nombre_actor || "Visitante"}</strong>
                    {r.rol_actor && <span className="db-sub">{r.rol_actor}</span>}
                  </td>
                  <td><span className={`db-tipo ${r.tipo}`}>{ETIQUETA_TIPO[r.tipo] || r.tipo}</span></td>
                  <td className="db-desc">{r.descripcion}</td>
                  <td className="db-ip">{r.ip || "-"}</td>
                </tr>
              ))}
            </tbody>
          </table>

          {cargando && <div className="db-estado">Cargando registro...</div>}
          {!cargando && error && <div className="db-estado db-error">{error}</div>}
          {!cargando && !error && registros.length === 0 && (
            <div className="db-estado">No hay actividad con estos filtros.</div>
          )}
        </div>

        {total > 0 && (
          <div className="db-pie-tabla">
            <span>Mostrando {desde}–{hasta} de {total}</span>
            <div className="db-paginas">
              <button type="button" disabled={page <= 1} onClick={() => setPage((p) => p - 1)} aria-label="Página anterior">‹</button>
              <span>Página {page} de {totalPages}</span>
              <button type="button" disabled={page >= totalPages} onClick={() => setPage((p) => p + 1)} aria-label="Página siguiente">›</button>
            </div>
          </div>
        )}
      </div>

      <Footer />
    </div>
  );
}
