import React, { useEffect, useState, useCallback, useMemo } from "react";
import { useNavigate, useParams } from "react-router-dom";
import Navbar from "../components/Navbar.jsx";
import Footer from "../components/Footer.jsx";
import { useAuth } from "../context/AuthContext";
import { useAlerta } from "../context/AlertaContext.jsx";
import { getEstudio, getImagenUrl } from "../services/estudio.services.js";
import { getDisponibilidadArriendos, crearArriendo } from "../services/arriendo.services.js";
import { User, Ruler, CircleCheck, CircleX, ArrowLeft } from "@sketchicon/lucide";
import Icono from "../components/Icono.jsx";
import useSwitchModulo from "../hooks/useSwitchModulo.js";
import { nombreMes, mesCorto, mesNombreLargo, sumarMeses, plata } from "../constants//meses.js";
import "../styles/Estudio.css";
import "../styles/EstudioDetalle.css";

export default function EstudioDetalle() {
  const { id_estudio } = useParams();
  const { user } = useAuth();
  const navigate = useNavigate();
  const { alerta } = useAlerta();
  const puedeGestionar = user?.rol === "Fundador/a" || user?.rol === "Admin";
  const { cargado: switchesCargados, talleresHabilitado } = useSwitchModulo();

  const [estudio, setEstudio] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  const [disp, setDisp] = useState(null);
  const [arrendando, setArrendando] = useState(false);
  const [arriendoForm, setArriendoForm] = useState({ mes_inicio: "", meses: 1 });
  const [enviandoArriendo, setEnviandoArriendo] = useState(false);

  useEffect(() => {
    let activo = true;
    setLoading(true);
    setError(null);
    getEstudio(id_estudio)
      .then((data) => {
        if (activo) setEstudio(data);
      })
      .catch((err) => {
        console.error(err);
        if (activo) {
          setError(err.response?.status === 404 ? "Este taller no existe." : "No se pudo cargar el taller.");
        }
      })
      .finally(() => {
        if (activo) setLoading(false);
      });
    return () => {
      activo = false;
    };
  }, [id_estudio]);

  const fetchDisponibilidad = useCallback(async () => {
    try {
      setDisp(await getDisponibilidadArriendos());
    } catch (err) {
      console.error(err);
      setDisp(null);
    }
  }, []);

  useEffect(() => {
    fetchDisponibilidad();
  }, [fetchDisponibilidad]);

  const idNum = estudio?.id_estudio;

  const libres = useMemo(() => {
    if (!disp || idNum == null) return [];
    const ocup = new Set(disp.ocupados[idNum] || []);
    return disp.meses.filter((m) => !ocup.has(m));
  }, [disp, idNum]);

  const ocupados = useMemo(() => new Set(disp?.ocupados[idNum] || []), [disp, idNum]);

  const maxMesesDesde = useCallback(
    (inicio) => {
      const set = new Set(libres);
      let n = 0;
      while (n < 12 && set.has(sumarMeses(inicio, n))) n++;
      return n;
    },
    [libres]
  );

  const handleReservar = () => {
    if (!user) {
      navigate("/login");
      return;
    }
    if (libres.length === 0) {
      alerta("Este taller no tiene meses libres por ahora.", { tipo: "info", titulo: "Sin disponibilidad" });
      return;
    }
    setArriendoForm({ mes_inicio: libres[0], meses: 1 });
    setArrendando(true);
  };

  const cambiarMesInicio = (mes_inicio) => {
    const max = maxMesesDesde(mes_inicio);
    setArriendoForm((f) => ({ mes_inicio, meses: Math.min(f.meses, max) || 1 }));
  };

  const confirmarArriendo = async (e) => {
    e.preventDefault();
    setEnviandoArriendo(true);
    try {
      await crearArriendo({
        id_estudio: estudio.id_estudio,
        mes_inicio: arriendoForm.mes_inicio,
        meses: Number(arriendoForm.meses),
      });
      setArrendando(false);
      alerta(
        `Tu arriendo de ${estudio.nombre} quedó confirmado desde ${nombreMes(arriendoForm.mes_inicio)}.`,
        { tipo: "exito", titulo: "Arriendo confirmado" }
      );
    } catch (err) {
      console.error(err);
      alerta(err.response?.data?.message || "No se pudo crear el arriendo.", { tipo: "error" });
    } finally {
      setEnviandoArriendo(false);
      fetchDisponibilidad();
    }
  };

  const resumenArriendo = useMemo(() => {
    if (!arrendando || !estudio || !arriendoForm.mes_inicio) return null;
    const n = Number(arriendoForm.meses);
    return {
      desde: mesNombreLargo(arriendoForm.mes_inicio),
      hasta: mesNombreLargo(sumarMeses(arriendoForm.mes_inicio, n - 1)),
      total: estudio.precio * n,
      max: maxMesesDesde(arriendoForm.mes_inicio),
    };
  }, [arrendando, estudio, arriendoForm, maxMesesDesde]);

  if (switchesCargados && !talleresHabilitado && !puedeGestionar) {
    return (
      <div className="estudios-page">
        <Navbar />
        <div className="modulo-deshabilitado" role="status">
          <h1>Talleres</h1>
          <p>Este módulo no está disponible por ahora. ¡Vuelve pronto!</p>
        </div>
        <Footer />
      </div>
    );
  }

  const textoDisp = !estudio
    ? ""
    : !estudio.disponible
      ? "No disponible por ahora"
      : !disp
        ? ""
        : libres.length === 0
          ? "Sin meses libres por ahora"
          : libres[0] === disp.meses[0]
            ? "Disponible desde este mes"
            : `Libre desde ${nombreMes(libres[0])}`;

  return (
    <div className="estudios-page">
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

      <div className="estudios-wrap detalle-wrap">

        {loading && <p className="estado-msg">Cargando taller...</p>}
        {!loading && error && <p className="estado-msg estado-error">{error}</p>}

        {!loading && !error && estudio && (
          <article className="estudio-card detalle-card">
            <div
              className="estudio-img detalle-img"
              style={estudio.imagen ? { backgroundImage: `url(${getImagenUrl(estudio.imagen)})` } : undefined}
            >
              <span className={`estado-icono ${estudio.disponible ? "libre" : "ocupado"}`}>
                {estudio.disponible ? <Icono icon={CircleCheck} size={22} /> : <Icono icon={CircleX} size={22} />}
              </span>
            </div>

            <div className="estudio-info detalle-info">
              <h1 className="detalle-titulo">{estudio.nombre}</h1>

              <p className="estudio-h-desc">
                {estudio.descripcion || "Espacio de trabajo para arriendo mensual."}
              </p>

              <div className="estudio-h-datos">
                <p>
                  <span className="ico"><Icono icon={User} size={18} /></span> {estudio.capacidad} Personas
                </p>
                <p>
                  <span className="ico"><Icono icon={Ruler} size={18} /></span> {estudio.ancho_metros} x {estudio.largo_metros} metros
                  {" "}({(estudio.ancho_metros * estudio.largo_metros).toFixed(0)} m²)
                </p>
              </div>

              {disp && estudio.disponible && (
                <div className="estudio-meses">
                  <span className="estudio-meses-titulo">{textoDisp}</span>
                  <ul aria-label="Disponibilidad de los próximos meses">
                    {disp.meses.map((m) => (
                      <li
                        key={m}
                        className={ocupados.has(m) ? "ocupado" : "libre"}
                        title={`${mesNombreLargo(m)}: ${ocupados.has(m) ? "arrendado" : "libre"}`}
                      >
                        {mesCorto(m)}
                      </li>
                    ))}
                  </ul>
                </div>
              )}

              {(!disp || !estudio.disponible) && textoDisp && (
                <p className="estudio-meses-titulo">{textoDisp}</p>
              )}

              <div className="estudio-footer">
                <span className="estudio-precio">{plata(estudio.precio)} / mensuales</span>
                <button
                  className="reservar-btn"
                  disabled={!estudio.disponible || (disp && libres.length === 0)}
                  onClick={handleReservar}
                >
                  {user ? "Arrendar" : "Inicia sesión para arrendar"}
                </button>
              </div>
            </div>
          </article>
        )}
      </div>

      <Footer />

      {arrendando && resumenArriendo && (
        <div className="modal-overlay" onClick={(e) => e.target === e.currentTarget && setArrendando(false)}>
          <div className="modal-box">
            <h2>Arrendar {estudio.nombre}</h2>
            <form onSubmit={confirmarArriendo}>
              <div className="form-row">
                <div className="form-group">
                  <label htmlFor="arriendo-mes">Mes de inicio</label>
                  <select
                    id="arriendo-mes"
                    value={arriendoForm.mes_inicio}
                    onChange={(e) => cambiarMesInicio(e.target.value)}
                  >
                    {libres.map((m) => (
                      <option key={m} value={m}>{mesNombreLargo(m)}</option>
                    ))}
                  </select>
                </div>
                <div className="form-group">
                  <label htmlFor="arriendo-cantidad">Cantidad de meses</label>
                  <select
                    id="arriendo-cantidad"
                    value={arriendoForm.meses}
                    onChange={(e) => setArriendoForm((f) => ({ ...f, meses: Number(e.target.value) }))}
                  >
                    {Array.from({ length: resumenArriendo.max }, (_, i) => i + 1).map((n) => (
                      <option key={n} value={n}>{n} {n === 1 ? "mes" : "meses"}</option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="arriendo-resumen">
                <p>
                  {arriendoForm.meses === 1
                    ? <>Arriendo de <b>{resumenArriendo.desde}</b></>
                    : <>Desde <b>{resumenArriendo.desde}</b> hasta <b>{resumenArriendo.hasta}</b></>}
                </p>
                <p className="arriendo-total">
                  {plata(estudio.precio)} x {arriendoForm.meses} = <b>{plata(resumenArriendo.total)}</b>
                </p>
                <small>
                  Los meses se arriendan completos. La confirmación es inmediata si siguen libres. El pago se
                  coordina con el equipo de Casa Maestra.
                </small>
              </div>

              <div className="modal-actions">
                <button type="button" className="btn-ghost" onClick={() => setArrendando(false)}>Cancelar</button>
                <button type="submit" className="btn-primary" disabled={enviandoArriendo}>
                  {enviandoArriendo ? "Confirmando..." : "Confirmar arriendo"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}