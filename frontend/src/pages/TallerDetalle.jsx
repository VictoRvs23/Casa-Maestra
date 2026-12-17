import React, { useEffect, useState, useCallback, useMemo } from "react";
import { useNavigate, useParams } from "react-router-dom";
import Navbar from "../components/Navbar.jsx";
import Footer from "../components/Footer.jsx";
import { useAuth } from "../context/AuthContext";
import { useAlerta } from "../context/AlertaContext.jsx";
import { getTaller, getImagenUrl } from "../services/taller.services.js";
import { getDisponibilidadArriendos, crearSolicitudArriendo } from "../services/arriendo.services.js";
import { User, Ruler, CircleCheck, CircleX, ArrowLeft } from "@sketchicon/lucide";
import Icono from "../components/Icono.jsx";
import CarruselImagenes from "../components/CarruselImagenes.jsx";
import useSwitchModulo from "../hooks/useSwitchModulo.js";
import { nombreMes, mesCorto, mesNombreLargo, sumarMeses, plata } from "../constants/meses.js";
import "../styles/Taller.css";
import "../styles/TallerDetalle.css";

export default function TallerDetalle() {
  const { id_taller } = useParams();
  const { user } = useAuth();
  const navigate = useNavigate();
  const { alerta } = useAlerta();
  const puedeGestionar = user?.rol === "Fundador/a" || user?.rol === "Admin";
  const { cargado: switchesCargados, talleresHabilitado } = useSwitchModulo();

  const [taller, setTaller] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  const [disp, setDisp] = useState(null);
  const [arrendando, setArrendando] = useState(false);
  const [arriendoForm, setArriendoForm] = useState({
    mes_inicio: "",
    meses: 1,
    nombre: "",
    apellido: "",
    rut: "",
    email: "",
    telefono: "",
    rubro: "",
    redes: "",
    descripcion: "",
  });
  const [enviandoArriendo, setEnviandoArriendo] = useState(false);

  useEffect(() => {
    let activo = true;
    setLoading(true);
    setError(null);
    getTaller(id_taller)
      .then((data) => {
        if (activo) setTaller(data);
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
  }, [id_taller]);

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

  const idNum = taller?.id_taller;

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
    setArriendoForm({
      mes_inicio: libres[0],
      meses: 1,
      nombre: user.nombre || "",
      apellido: user.apellido || "",
      rut: user.rut || "",
      email: user.email || "",
      telefono: user.telefono || "",
      rubro: "",
      redes: "",
      descripcion: "",
    });
    setArrendando(true);
  };

  const cambiarMesInicio = (mes_inicio) => {
    const max = maxMesesDesde(mes_inicio);
    setArriendoForm((f) => ({ mes_inicio, meses: Math.min(f.meses, max) || 1 }));
  };

  const cambiarDato = (campo) => (e) => setArriendoForm((f) => ({ ...f, [campo]: e.target.value }));

  const confirmarArriendo = async (e) => {
    e.preventDefault();
    setEnviandoArriendo(true);
    try {
      await crearSolicitudArriendo({
        id_taller: taller.id_taller,
        mes_inicio: arriendoForm.mes_inicio,
        meses: Number(arriendoForm.meses),
        nombre: arriendoForm.nombre.trim(),
        apellido: arriendoForm.apellido.trim(),
        rut: arriendoForm.rut.trim(),
        email: arriendoForm.email.trim(),
        telefono: arriendoForm.telefono.trim(),
        rubro: arriendoForm.rubro.trim(),
        redes: arriendoForm.redes.trim(),
        descripcion: arriendoForm.descripcion.trim(),
      });
      setArrendando(false);
      alerta(
        `Recibimos tu solicitud para arrendar ${taller.nombre}. El equipo la revisará y te avisaremos por notificación y correo.`,
        { tipo: "exito", titulo: "Solicitud enviada" }
      );
    } catch (err) {
      console.error(err);
      alerta(err.response?.data?.message || "No se pudo enviar la solicitud.", { tipo: "error" });
    } finally {
      setEnviandoArriendo(false);
      fetchDisponibilidad();
    }
  };

  const resumenArriendo = useMemo(() => {
    if (!arrendando || !taller || !arriendoForm.mes_inicio) return null;
    const n = Number(arriendoForm.meses);
    return {
      desde: mesNombreLargo(arriendoForm.mes_inicio),
      hasta: mesNombreLargo(sumarMeses(arriendoForm.mes_inicio, n - 1)),
      total: taller.precio * n,
      max: maxMesesDesde(arriendoForm.mes_inicio),
    };
  }, [arrendando, taller, arriendoForm, maxMesesDesde]);

  if (switchesCargados && !talleresHabilitado && !puedeGestionar) {
    return (
      <div className="talleres-page">
        <Navbar />
        <div className="modulo-deshabilitado" role="status">
          <h1>Talleres</h1>
          <p>Este módulo no está disponible por ahora. ¡Vuelve pronto!</p>
        </div>
        <Footer />
      </div>
    );
  }

  const textoDisp = !taller
    ? ""
    : !taller.disponible
      ? "No disponible por ahora"
      : !disp
        ? ""
        : libres.length === 0
          ? "Sin meses libres por ahora"
          : libres[0] === disp.meses[0]
            ? "Disponible desde este mes"
            : `Libre desde ${nombreMes(libres[0])}`;

  return (
    <div className="talleres-page">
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

      <div className="talleres-wrap detalle-wrap">

        {loading && <p className="estado-msg">Cargando taller...</p>}
        {!loading && error && <p className="estado-msg estado-error">{error}</p>}

        {!loading && !error && taller && (
          <article className="taller-card detalle-card">
            <CarruselImagenes
              imagenes={(taller.imagenes || (taller.imagen ? [{ ruta: taller.imagen }] : [])).map((i) => getImagenUrl(i.ruta))}
              alt={taller.nombre}
            >
              <span className={`estado-icono ${taller.disponible ? "libre" : "ocupado"}`}>
                {taller.disponible ? <Icono icon={CircleCheck} size={22} /> : <Icono icon={CircleX} size={22} />}
              </span>
            </CarruselImagenes>

            <div className="taller-info detalle-info">
              <h1 className="detalle-titulo">{taller.nombre}</h1>

              <p className="taller-h-desc">
                {taller.descripcion || "Espacio de trabajo para arriendo mensual."}
              </p>

              <div className="taller-h-datos">
                <p>
                  <span className="ico"><Icono icon={User} size={18} /></span> {taller.capacidad} Personas
                </p>
                <p>
                  <span className="ico"><Icono icon={Ruler} size={18} /></span> {taller.ancho_metros} x {taller.largo_metros} metros
                  {" "}({(taller.ancho_metros * taller.largo_metros).toFixed(0)} m²)
                </p>
              </div>

              {disp && taller.disponible && (
                <div className="taller-meses">
                  <span className="taller-meses-titulo">{textoDisp}</span>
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

              {(!disp || !taller.disponible) && textoDisp && (
                <p className="taller-meses-titulo">{textoDisp}</p>
              )}

              <div className="taller-footer">
                <span className="taller-precio">{plata(taller.precio)} / mensuales</span>
                <button
                  className="reservar-btn"
                  disabled={!taller.disponible || (disp && libres.length === 0)}
                  onClick={handleReservar}
                >
                  {user ? "Solicitar arriendo" : "Inicia sesión para solicitar"}
                </button>
              </div>
            </div>
          </article>
        )}
      </div>

      <Footer />

      {arrendando && resumenArriendo && (
        <div className="modal-overlay" onClick={(e) => e.target === e.currentTarget && setArrendando(false)}>
          <div className="modal-box modal-box-solicitud">
            <h2>Solicitar {taller.nombre}</h2>
            <form onSubmit={confirmarArriendo}>
              <h3 className="solicitud-subtitulo">¿Qué período necesitas?</h3>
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
                  {plata(taller.precio)} x {arriendoForm.meses} = <b>{plata(resumenArriendo.total)}</b>
                </p>
              </div>

              <h3 className="solicitud-subtitulo">Tus datos</h3>
              <div className="form-row">
                <div className="form-group">
                  <label htmlFor="sol-nombre">Nombre</label>
                  <input id="sol-nombre" value={arriendoForm.nombre} onChange={cambiarDato("nombre")} maxLength={60} required />
                </div>
                <div className="form-group">
                  <label htmlFor="sol-apellido">Apellido</label>
                  <input id="sol-apellido" value={arriendoForm.apellido} onChange={cambiarDato("apellido")} maxLength={60} required />
                </div>
              </div>
              <div className="form-row">
                <div className="form-group">
                  <label htmlFor="sol-rut">RUT</label>
                  <input id="sol-rut" placeholder="12.345.678-9" value={arriendoForm.rut} onChange={cambiarDato("rut")} maxLength={12} required />
                </div>
                <div className="form-group">
                  <label htmlFor="sol-rubro">Rubro u oficio</label>
                  <input id="sol-rubro" placeholder="Ej: cerámica, fotografía" value={arriendoForm.rubro} onChange={cambiarDato("rubro")} maxLength={80} required />
                </div>
              </div>

              <h3 className="solicitud-subtitulo">Contacto</h3>
              <div className="form-row">
                <div className="form-group">
                  <label htmlFor="sol-email">Correo</label>
                  <input id="sol-email" type="email" value={arriendoForm.email} onChange={cambiarDato("email")} maxLength={120} required />
                </div>
                <div className="form-group">
                  <label htmlFor="sol-telefono">Teléfono</label>
                  <input id="sol-telefono" type="tel" placeholder="+56 9 1234 5678" value={arriendoForm.telefono} onChange={cambiarDato("telefono")} maxLength={15} required />
                </div>
              </div>
              <div className="form-group">
                <label htmlFor="sol-redes">Instagram o sitio web (opcional)</label>
                <input id="sol-redes" value={arriendoForm.redes} onChange={cambiarDato("redes")} maxLength={150} />
              </div>

              <h3 className="solicitud-subtitulo">Cuéntanos de ti</h3>
              <div className="form-group">
                <label htmlFor="sol-descripcion">¿Por qué quieres arrendar un espacio y ser parte de Casa Maestra?</label>
                <textarea
                  id="sol-descripcion"
                  rows={4}
                  minLength={20}
                  maxLength={800}
                  value={arriendoForm.descripcion}
                  onChange={cambiarDato("descripcion")}
                  required
                />
                <small className="solicitud-contador">{arriendoForm.descripcion.length}/800 (mínimo 20)</small>
              </div>

              <p className="solicitud-aviso">
                El equipo de Casa Maestra revisará tu solicitud. Si la aprueba, el arriendo queda confirmado y te
                contactaremos para coordinar el pago. Te avisaremos por notificación y correo.
              </p>

              <div className="modal-actions">
                <button type="button" className="btn-ghost" onClick={() => setArrendando(false)}>Cancelar</button>
                <button type="submit" className="btn-primary" disabled={enviandoArriendo}>
                  {enviandoArriendo ? "Enviando..." : "Enviar solicitud"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}