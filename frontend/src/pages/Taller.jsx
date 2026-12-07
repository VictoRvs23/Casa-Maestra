import React, { useEffect, useState, useCallback } from "react";
import { useNavigate } from "react-router-dom";
import Navbar from "../components/Navbar.jsx";
import Footer from "../components/Footer.jsx";
import { useAuth } from "../context/AuthContext";
import { useAlerta } from "../context/AlertaContext.jsx";
import {
  getTalleres,
  createTaller,
  updateTaller,
  deleteTaller,
  getImagenUrl,
} from "../services/taller.services.js";
import { plata } from "../constants/meses.js";
import { Search, User, Pencil, Trash2, Ruler, CircleCheck, CircleX } from "@sketchicon/lucide";
import Icono from "../components/Icono.jsx";
import SwitchModulo from "../components/SwitchModulo.jsx";
import useSwitchModulo from "../hooks/useSwitchModulo.js";
import useRecorteImagen from "../hooks/useRecorteImagen.jsx";
import "../styles/Taller.css";

const ESTADO_INICIAL_FORM = {
  nombre: "",
  descripcion: "",
  capacidad: "",
  ancho_metros: "",
  largo_metros: "",
  precio: "",
  disponible: true,
};

export default function Talleres() {
  const { user } = useAuth();
  const navigate = useNavigate();
  const { alerta, confirmar } = useAlerta();
  const { recortar, modalRecorte } = useRecorteImagen();
  const puedeGestionar = user?.rol === "Fundador/a" || user?.rol === "Admin";
  const { cargado: switchesCargados, talleresHabilitado } = useSwitchModulo();

  const [talleres, setTalleres] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  const [capacidadFiltro, setCapacidadFiltro] = useState("");
  const [busquedaInput, setBusquedaInput] = useState("");
  const [busquedaAplicada, setBusquedaAplicada] = useState("");

  const [modalAbierto, setModalAbierto] = useState(false);
  const [editandoId, setEditandoId] = useState(null);

  const [form, setForm] = useState(ESTADO_INICIAL_FORM);
  const [imagenArchivo, setImagenArchivo] = useState(null);

  const fetchTalleres = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const data = await getTalleres({
        tipo_arriendo: "mensual",
        capacidad: capacidadFiltro,
        busqueda: busquedaAplicada,
        limit: 24,
      });
      setTalleres(data.talleres);
    } catch (err) {
      console.error(err);
      setError("No se pudieron cargar los talleres.");
    } finally {
      setLoading(false);
    }
  }, [capacidadFiltro, busquedaAplicada]);

  useEffect(() => {
    fetchTalleres();
  }, [fetchTalleres]);

  const irADetalle = (taller) => navigate(`/talleres/${taller.id_taller}`);

  const aplicarBusqueda = () => setBusquedaAplicada(busquedaInput);

  const abrirCrear = () => {
    setEditandoId(null);
    setForm(ESTADO_INICIAL_FORM);
    setImagenArchivo(null);
    setModalAbierto(true);
  };

  const abrirEditar = (taller) => {
    setEditandoId(taller.id_taller);
    setForm({
      nombre: taller.nombre,
      descripcion: taller.descripcion || "",
      capacidad: taller.capacidad,
      ancho_metros: taller.ancho_metros,
      largo_metros: taller.largo_metros,
      precio: taller.precio,
      disponible: taller.disponible,
    });
    setImagenArchivo(null);
    setModalAbierto(true);
  };

  const handleFormChange = (e) => {
    const { name, value, type, checked } = e.target;
    setForm((f) => ({ ...f, [name]: type === "checkbox" ? checked : value }));
  };

  const handleFileChange = async (e) => {
    const file = e.target.files[0];
    e.target.value = "";
    if (!file) return;
    const recortada = await recortar(file, {
      aspect: 4 / 3,
      anchoSalida: 1200,
      titulo: "Ajusta la imagen del taller",
    });
    if (recortada) setImagenArchivo(recortada);
  };

  const handleGuardar = async (e) => {
    e.preventDefault();

    const formData = new FormData();
    formData.append("nombre", form.nombre);
    formData.append("descripcion", form.descripcion);
    formData.append("capacidad", Number(form.capacidad));
    formData.append("ancho_metros", Number(form.ancho_metros));
    formData.append("largo_metros", Number(form.largo_metros));
    formData.append("precio", Number(form.precio));
    formData.append("tipo_arriendo", "mensual");
    formData.append("disponible", form.disponible);

    if (imagenArchivo) {
      formData.append("imagen", imagenArchivo);
    }

    try {
      if (editandoId) {
        await updateTaller(editandoId, formData);
      } else {
        await createTaller(formData);
      }
      setModalAbierto(false);
      fetchTalleres();
      alerta(
        editandoId ? "El taller se actualizó correctamente." : "El taller se creó correctamente.",
        { tipo: "exito" }
      );
    } catch (err) {
      console.error(err);
      alerta(err.response?.data?.message || "No se pudo guardar el taller.", { tipo: "error" });
    }
  };

  const handleEliminar = async (taller) => {
    const ok = await confirmar(`¿Eliminar "${taller.nombre}"? Esta acción no se puede deshacer.`, {
      textoConfirmar: "Eliminar",
    });
    if (!ok) return;
    try {
      await deleteTaller(taller.id_taller);
      fetchTalleres();
      alerta("El taller se eliminó correctamente.", { tipo: "exito" });
    } catch (err) {
      console.error(err);
      alerta("No se pudo eliminar el taller.", { tipo: "error" });
    }
  };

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

  return (
    <div className="talleres-page">
      <Navbar />

      <div className="talleres-hero">
        <h1>Talleres</h1>
        <p>Reserva el espacio adecuado para tu oficio: salas equipadas mensualmente.</p>
      </div>

      <div className="talleres-wrap">
        {puedeGestionar && (
          <div className="talleres-admin-barra">
            <SwitchModulo />
          </div>
        )}

        <div className="talleres-filters">
          <div className="filter-field">
            <label>Capacidad mínima</label>
            <select value={capacidadFiltro} onChange={(e) => setCapacidadFiltro(e.target.value)}>
              <option value="">Cualquiera</option>
              <option value="2">2 o más personas</option>
              <option value="6">6 o más personas</option>
              <option value="10">10 o más personas</option>
            </select>
          </div>

          <div className="filter-field">
            <label>Buscar por nombre</label>
            <input
              type="text"
              placeholder="Ej: Taller 2"
              value={busquedaInput}
              onChange={(e) => setBusquedaInput(e.target.value)}
              onKeyDown={(e) => e.key === "Enter" && aplicarBusqueda()}
            />
          </div>

          <button className="search-btn" onClick={aplicarBusqueda} aria-label="Buscar">
            <Icono icon={Search} size={20} />
          </button>

          {user && (
            <button className="arriendos-link" onClick={() => navigate("/talleres/arriendos")}>
              {puedeGestionar ? "Ver arriendos" : "Mis arriendos"}
            </button>
          )}

          {puedeGestionar && (
            <button className="create-btn" onClick={abrirCrear}>
              + Crear taller
            </button>
          )}
        </div>

        {loading && <p className="estado-msg">Cargando talleres...</p>}
        {!loading && error && <p className="estado-msg estado-error">{error}</p>}
        {!loading && !error && talleres.length === 0 && (
          <p className="estado-msg">No hay talleres que coincidan con tu búsqueda.</p>
        )}

        <div className="talleres-lista">
          {!loading && !error && talleres.map((taller) => {
            return (
              <article
                className="taller-card taller-h taller-clicable"
                key={taller.id_taller}
                role="link"
                tabIndex={0}
                aria-label={`Ver detalles de ${taller.nombre}`}
                onClick={() => irADetalle(taller)}
                onKeyDown={(e) => {
                  if (e.target === e.currentTarget && (e.key === "Enter" || e.key === " ")) {
                    e.preventDefault();
                    irADetalle(taller);
                  }
                }}
              >
                <div
                  className="taller-img"
                  style={taller.imagen ? { backgroundImage: `url(${getImagenUrl(taller.imagen)})` } : undefined}
                >
                  <span className="taller-badge">{taller.nombre}</span>
                  <span className={`estado-icono ${taller.disponible ? "libre" : "ocupado"}`}>
                    {taller.disponible ? <Icono icon={CircleCheck} size={22} /> : <Icono icon={CircleX} size={22} />}
                  </span>
                </div>

                <div className="taller-info taller-h-info">
                  <div className="taller-h-datos">
                    <p>
                      <span className="ico"><Icono icon={User} size={18} /></span> {taller.capacidad} Personas
                    </p>
                    <p>
                      <span className="ico"><Icono icon={Ruler} size={18} /></span>{" "}
                      {(taller.ancho_metros * taller.largo_metros).toFixed(0)} m²
                    </p>
                  </div>

                  <div className="taller-footer">
                    <span className="taller-precio">
                      {plata(taller.precio)} / mensuales
                    </span>
                    <span className="taller-ver-mas">Ver detalles →</span>
                  </div>

                  {puedeGestionar && (
                    <div className="admin-actions">
                      <button onClick={(e) => { e.stopPropagation(); abrirEditar(taller); }}>
                        <Icono icon={Pencil} size={18} /> Editar
                      </button>
                      <button onClick={(e) => { e.stopPropagation(); handleEliminar(taller); }} className="danger">
                        <Icono icon={Trash2} size={18} /> Eliminar
                      </button>
                    </div>
                  )}
                </div>
              </article>
            );
          })}
        </div>
      </div>

      <Footer />

      {modalAbierto && (
        <div className="modal-overlay" onClick={(e) => e.target === e.currentTarget && setModalAbierto(false)}>
          <div className="modal-box">
            <h2>{editandoId ? "Editar taller" : "Crear taller"}</h2>
            <form onSubmit={handleGuardar}>
              <div className="form-group">
                <label>Nombre</label>
                <input name="nombre" value={form.nombre} onChange={handleFormChange} required />
              </div>

              <div className="form-group">
                <label>Descripción</label>
                <textarea name="descripcion" value={form.descripcion} onChange={handleFormChange} rows={3} />
              </div>

              <div className="form-row">
                <div className="form-group">
                  <label>Capacidad (personas)</label>
                  <input type="number" name="capacidad" min="1" value={form.capacidad} onChange={handleFormChange} required />
                </div>
                <div className="form-group">
                  <label>Precio mensual (CLP)</label>
                  <input type="number" name="precio" min="0" value={form.precio} onChange={handleFormChange} required />
                </div>
              </div>

              <div className="form-row">
                <div className="form-group">
                  <label>Ancho (m)</label>
                  <input type="number" name="ancho_metros" min="0" step="0.1" value={form.ancho_metros} onChange={handleFormChange} required />
                </div>
                <div className="form-group">
                  <label>Largo (m)</label>
                  <input type="number" name="largo_metros" min="0" step="0.1" value={form.largo_metros} onChange={handleFormChange} required />
                </div>
              </div>

              <div className="form-group">
                <label>Imagen del taller (opcional)</label>
                <div className="file-upload-container">
                  <label className="custom-file-upload">
                    Subir Imagen
                    <input
                      type="file"
                      accept="image/*"
                      onChange={handleFileChange}
                      style={{ display: "none" }}
                    />
                  </label>
                  <span className="file-upload-name">
                    {imagenArchivo ? imagenArchivo.name : "Ningún archivo seleccionado"}
                  </span>
                </div>
              </div>

              <label className="checkbox-row">
                <input type="checkbox" name="disponible" checked={form.disponible} onChange={handleFormChange} />
                Disponible para arriendo
              </label>

              <div className="modal-actions">
                <button type="button" className="btn-ghost" onClick={() => setModalAbierto(false)}>Cancelar</button>
                <button type="submit" className="btn-primary">Guardar</button>
              </div>
            </form>
          </div>
        </div>
      )}

      {modalRecorte}
    </div>
  );
}