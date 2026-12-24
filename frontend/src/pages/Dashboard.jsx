import React, { useCallback, useEffect, useState } from "react";
import { Link, Navigate } from "react-router-dom";
import Navbar from "../components/Navbar.jsx";
import Footer from "../components/Footer.jsx";
import { useAuth } from "../context/AuthContext";
import { getAvatarUrl } from "../services/usuario.services.js";
import { getResumenDashboard, ETIQUETA_TIPO, hace } from "../services/dashboard.services.js";
import "../styles/Taller.css";
import "../styles/Dashboard.css";

const RANGOS = [
  { dias: 1, label: "Hoy", previo: "ayer" },
  { dias: 7, label: "7 días", previo: "los 7 días anteriores" },
  { dias: 30, label: "30 días", previo: "los 30 días anteriores" },
];

const iniciales = (u) => `${u.nombre?.[0] ?? ""}${u.apellido?.[0] ?? ""}`.toUpperCase();

export default function Dashboard() {
  const { user, loading } = useAuth();
  const esStaff = user?.rol === "Fundador/a" || user?.rol === "Admin";

  const [dias, setDias] = useState(7);
  const [datos, setDatos] = useState(null);
  const [cargando, setCargando] = useState(true);
  const [error, setError] = useState("");

  const cargar = useCallback(async () => {
    try {
      setDatos(await getResumenDashboard(dias));
      setError("");
    } catch (err) {
      setError(err.response?.data?.message || "No se pudo cargar el dashboard.");
    } finally {
      setCargando(false);
    }
  }, [dias]);

  useEffect(() => {
    if (!esStaff) return undefined;
    setCargando(true);
    cargar();
    const intervalo = setInterval(() => {
      if (document.visibilityState === "visible") cargar();
    }, 60000);
    return () => clearInterval(intervalo);
  }, [esStaff, cargar]);

  if (loading) return null;
  if (!esStaff) return <Navigate to="/" replace />;

  const rango = RANGOS.find((r) => r.dias === dias);
  const k = datos?.kpis;
  const diferencia = k ? k.nuevos - k.nuevos_previos : 0;
  const maxSemana = datos ? Math.max(1, ...datos.semanas.map((s) => s.nuevos)) : 1;
  const totalRoles = datos ? Math.max(1, ...datos.roles.map((r) => r.n)) : 1;
  const hayPendientes = datos?.pendientes.some((p) => p.n > 0);

  return (
    <div className="talleres-page">
      <Navbar />

      <div className="talleres-hero">
        <h1>Dashboard</h1>
        <p>Un vistazo a cómo va Casa Maestra.</p>
      </div>

      <div className="talleres-wrap db-wrap">
        <div className="db-barra">
          <div className="db-tabs" role="tablist" aria-label="Período">
            {RANGOS.map((r) => (
              <button
                key={r.dias}
                type="button"
                role="tab"
                aria-selected={dias === r.dias}
                className={`db-tab ${dias === r.dias ? "activo" : ""}`}
                onClick={() => setDias(r.dias)}
              >
                {r.label}
              </button>
            ))}
          </div>
          {datos && (
            <span className="db-actualizado">
              Actualizado {new Date(datos.generado).toLocaleTimeString("es-CL", { hour: "2-digit", minute: "2-digit" })}
            </span>
          )}
        </div>

        {cargando && !datos && <p className="estado-msg">Cargando dashboard...</p>}
        {error && <p className="estado-msg db-error">{error}</p>}

        {datos && (
          <>
            <div className="db-kpis">
              <div className="db-card db-kpi">
                <span className="db-kpi-label"><i className="db-punto verde" /> En línea ahora</span>
                <strong>{k.en_linea}</strong>
                <span className="db-kpi-nota">Activos en los últimos {datos.minutos_en_linea} min</span>
              </div>
              <div className="db-card db-kpi">
                <span className="db-kpi-label">Nuevos usuarios</span>
                <strong>{k.nuevos}</strong>
                <span className="db-kpi-nota">
                  {diferencia === 0
                    ? `Igual que ${rango.previo}`
                    : `${diferencia > 0 ? "+" : ""}${diferencia} que ${rango.previo}`}
                </span>
              </div>
              <div className="db-card db-kpi">
                <span className="db-kpi-label">Usuarios totales</span>
                <strong>{k.total}</strong>
                <span className="db-kpi-nota">
                  {k.desactivadas === 1 ? "1 cuenta desactivada" : `${k.desactivadas} cuentas desactivadas`}
                </span>
              </div>
              <div className="db-card db-kpi">
                <span className="db-kpi-label"><i className="db-punto ambar" /> Por atender</span>
                <strong>{k.por_atender}</strong>
                <span className="db-kpi-nota">Solicitudes, pagos y tickets</span>
              </div>
            </div>

            <div className="db-fila">
              <section className="db-card db-grande">
                <div className="db-cabecera">
                  <h2>Usuarios nuevos por semana</h2>
                  <span>Últimas 8 semanas</span>
                </div>
                <div
                  className="db-barras"
                  role="img"
                  aria-label={`Usuarios nuevos por semana: ${datos.semanas.map((s) => `${s.semana} ${s.nuevos}`).join(", ")}`}
                >
                  {datos.semanas.map((s, i) => (
                    <div key={`${s.semana}-${i}`} className="db-barra-col">
                      <span className="db-barra-valor">{s.nuevos}</span>
                      <div
                        className={`db-barra-fig ${i === datos.semanas.length - 1 ? "actual" : ""}`}
                        style={{ height: `${Math.max(3, Math.round((s.nuevos / maxSemana) * 100))}%` }}
                        title={`${s.semana}: ${s.nuevos}`}
                      />
                      <span className="db-barra-eje">{s.semana}</span>
                    </div>
                  ))}
                </div>
              </section>

              <section className="db-card db-chica">
                <div className="db-cabecera">
                  <h2>Usuarios por rol</h2>
                </div>
                <ul className="db-roles">
                  {datos.roles.map((r) => (
                    <li key={r.rol}>
                      <div><span>{r.rol}</span><span>{r.n}</span></div>
                      <div className="db-riel"><div style={{ width: `${Math.round((r.n / totalRoles) * 100)}%` }} /></div>
                    </li>
                  ))}
                </ul>
                {datos.tambien_residentes > 0 && (
                  <p className="db-pie">
                    {datos.tambien_residentes === 1
                      ? "1 fundador/admin también es residente."
                      : `${datos.tambien_residentes} fundadores/admins también son residentes.`}
                  </p>
                )}
              </section>
            </div>

            <div className="db-fila">
              <section className="db-card db-tercio">
                <div className="db-cabecera">
                  <h2>En línea ahora</h2>
                </div>
                {datos.en_linea.length === 0 && <p className="db-vacio">Nadie conectado en este momento.</p>}
                <ul className="db-lista">
                  {datos.en_linea.map((u) => (
                    <li key={u.id_usuario}>
                      {u.avatar ? (
                        <img className="db-avatar" src={getAvatarUrl(u.avatar)} alt="" />
                      ) : (
                        <span className="db-avatar">{iniciales(u)}</span>
                      )}
                      <div className="db-lista-texto">
                        <strong>{u.nombre} {u.apellido}</strong>
                        <span>{hace(u.ultima_actividad)}</span>
                      </div>
                      <span className="db-rol">{u.rol}</span>
                    </li>
                  ))}
                </ul>
                {k.en_linea > datos.en_linea.length && (
                  <p className="db-pie">+ {k.en_linea - datos.en_linea.length} más</p>
                )}
              </section>

              <section className="db-card db-medio">
                <div className="db-cabecera">
                  <h2>Actividad reciente</h2>
                  <Link to="/dashboard/actividad">Ver todo el registro →</Link>
                </div>
                {datos.actividad.length === 0 && <p className="db-vacio">Todavía no hay actividad registrada.</p>}
                <ul className="db-lista">
                  {datos.actividad.map((a) => (
                    <li key={a.id_registro}>
                      <span className={`db-tipo ${a.tipo}`}>{ETIQUETA_TIPO[a.tipo] || a.tipo}</span>
                      <div className="db-lista-texto">
                        <strong>{a.nombre_actor || "Visitante"}</strong>
                        <span>{a.descripcion}</span>
                      </div>
                      <span className="db-hora">{hace(a.created_at)}</span>
                    </li>
                  ))}
                </ul>
              </section>

              <section className="db-card db-tercio">
                <div className="db-cabecera">
                  <h2>Requiere atención</h2>
                </div>
                {!hayPendientes && <p className="db-vacio">Todo al día, no hay nada pendiente.</p>}
                <ul className="db-pendientes">
                  {datos.pendientes.map((p) => (
                    <li key={p.clave}>
                      <Link to={p.ruta} state={{ desdeDashboard: true }} className={p.n > 0 ? "con-pendiente" : ""}>
                        <span className="db-cuenta">{p.n}</span>
                        <span className="db-lista-texto">
                          <strong>{p.titulo}</strong>
                          <span>{p.detalle}</span>
                        </span>
                        <span aria-hidden="true">›</span>
                      </Link>
                    </li>
                  ))}
                </ul>
              </section>
            </div>
          </>
        )}
      </div>

      <Footer />
    </div>
  );
}
