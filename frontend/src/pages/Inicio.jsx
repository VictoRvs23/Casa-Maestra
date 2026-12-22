import React, { useEffect, useState, useCallback } from "react";
import { Link, useNavigate } from "react-router-dom";
import Navbar from "../components/Navbar.jsx";
import Footer from "../components/Footer.jsx";
import { useAuth } from "../context/AuthContext";
import { useAlerta } from "../context/AlertaContext.jsx";
import {
  getRubros,
  getRubro,
  createRubro,
  updateRubro,
  deleteRubro,
  getArtistasDisponibles,
  getImagenUrl,
} from "../services/rubro.services.js";
import { Pencil, Trash2 } from "@sketchicon/lucide";
import Icono from "../components/Icono.jsx";
import useRecorteImagen from "../hooks/useRecorteImagen.jsx";
import "../styles/Inicio.css";
import "../styles/Rubro.css";

const FORM_INICIAL = { nombre: "", descripcion: "" };

const Inicio = () => {
  const navigate = useNavigate();
  const { user } = useAuth();
  const { alerta, confirmar } = useAlerta();
  const { recortar, modalRecorte } = useRecorteImagen();
  const puedeGestionar = user?.rol === "Fundador/a" || user?.rol === "Admin";

  const [rubros, setRubros] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  const [modalAbierto, setModalAbierto] = useState(false);
  const [editandoId, setEditandoId] = useState(null);
  const [form, setForm] = useState(FORM_INICIAL);
  const [imagenArchivo, setImagenArchivo] = useState(null);
  const [artistasDisponibles, setArtistasDisponibles] = useState([]);
  const [artistasElegidos, setArtistasElegidos] = useState([]);
  const [guardando, setGuardando] = useState(false);

  const fetchRubros = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const data = await getRubros();
      setRubros(data.rubros);
    } catch (err) {
      console.error(err);
      setError("No se pudieron cargar los rubros.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchRubros();
  }, [fetchRubros]);

  const cargarArtistas = async () => {
    try {
      const data = await getArtistasDisponibles();
      setArtistasDisponibles(data.artistas);
    } catch (err) {
      console.error(err);
      setArtistasDisponibles([]);
    }
  };

  const abrirCrear = async () => {
    setEditandoId(null);
    setForm(FORM_INICIAL);
    setImagenArchivo(null);
    setArtistasElegidos([]);
    setModalAbierto(true);
    cargarArtistas();
  };

  const abrirEditar = async (rubro) => {
    try {
      const detalle = await getRubro(rubro.id_rubro);
      setEditandoId(rubro.id_rubro);
      setForm({ nombre: detalle.nombre, descripcion: detalle.descripcion || "" });
      setImagenArchivo(null);
      setArtistasElegidos(detalle.artistas.map((a) => a.id_usuario));
      setModalAbierto(true);
      cargarArtistas();
    } catch (err) {
      console.error(err);
      alerta("No se pudo abrir el rubro para editarlo.", { tipo: "error" });
    }
  };

  const cerrarModal = () => {
    setModalAbierto(false);
    setEditandoId(null);
    setForm(FORM_INICIAL);
    setImagenArchivo(null);
    setArtistasElegidos([]);
  };

  const handleFormChange = (e) => {
    setForm((f) => ({ ...f, [e.target.name]: e.target.value }));
  };

  const handleFileChange = async (e) => {
    const file = e.target.files[0];
    e.target.value = "";
    if (!file) return;
    const recortada = await recortar(file, {
      aspect: 16 / 10,
      anchoSalida: 1000,
      titulo: "Ajusta la imagen del rubro",
    });
    if (recortada) setImagenArchivo(recortada);
  };

  const toggleArtista = (id) => {
    setArtistasElegidos((actual) =>
      actual.includes(id) ? actual.filter((x) => x !== id) : [...actual, id]
    );
  };

  const handleGuardar = async (e) => {
    e.preventDefault();
    setGuardando(true);

    const formData = new FormData();
    formData.append("nombre", form.nombre);
    formData.append("descripcion", form.descripcion);
    formData.append("artistas", artistasElegidos.join(","));
    if (imagenArchivo) {
      formData.append("imagen", imagenArchivo);
    }

    try {
      if (editandoId) {
        await updateRubro(editandoId, formData);
      } else {
        await createRubro(formData);
      }
      cerrarModal();
      fetchRubros();
      alerta(
        editandoId ? "El rubro se actualizó correctamente." : "El rubro se creó correctamente.",
        { tipo: "exito" }
      );
    } catch (err) {
      console.error(err);
      alerta(err.response?.data?.message || "No se pudo guardar el rubro.", { tipo: "error" });
    } finally {
      setGuardando(false);
    }
  };

  const handleEliminar = async (rubro) => {
    const ok = await confirmar(`¿Eliminar el rubro "${rubro.nombre}"? Esta acción no se puede deshacer.`, {
      textoConfirmar: "Eliminar",
    });
    if (!ok) return;
    try {
      await deleteRubro(rubro.id_rubro);
      fetchRubros();
      alerta("El rubro se eliminó correctamente.", { tipo: "exito" });
    } catch (err) {
      console.error(err);
      alerta(err.response?.data?.message || "No se pudo eliminar el rubro.", { tipo: "error" });
    }
  };

  return (
    <div className="inicio-container">
      <Navbar />

      <section className="hero-section">
        <div className="hero-content">
          <h1 className="hero-title">CASA MAESTRA</h1>
          <p className="hero-subtitle">Explora rubros, modificaciones corporales y más</p>
          <div className="hero-buttons">
            <button className="hero-btn" onClick={() => navigate("/residentes")}>
              Conoce a nuestros residentes
            </button>
          </div>
        </div>
      </section>

      <section className="categories-section">
        {puedeGestionar && (
          <div className="rubros-toolbar">
            <button className="rubros-create-btn" onClick={abrirCrear}>
              + Crear rubro
            </button>
          </div>
        )}

        {loading && <p className="empty-categories">Cargando rubros...</p>}
        {!loading && error && <p className="empty-categories estado-error">{error}</p>}

        {!loading && !error && rubros.length === 0 && (
          <div className="empty-categories">
            <p>
              {puedeGestionar
                ? "Todavía no hay rubros. Crea el primero con el botón de arriba."
                : "Próximamente nuevos rubros disponibles. ¡Mantente atento!"}
            </p>
          </div>
        )}

        {!loading && !error && rubros.length > 0 && (
          <div className="categories-grid">
            {rubros.map((rubro) => {
              const imagen = getImagenUrl(rubro.imagen);
              return (
                <div className="category-card" key={rubro.id_rubro}>
                  <Link to={`/rubros/${rubro.id_rubro}`} className="category-link">
                    <div className="category-img-wrapper">
                      {imagen && <img src={imagen} alt={rubro.nombre} className="category-img" />}
                    </div>
                    <h3 className="category-title">{rubro.nombre}</h3>
                  </Link>

                  {puedeGestionar && (
                    <div className="category-admin-actions">
                      <button onClick={() => abrirEditar(rubro)}>
                        <Icono icon={Pencil} size={16} /> Editar
                      </button>
                      <button className="danger" onClick={() => handleEliminar(rubro)}>
                        <Icono icon={Trash2} size={16} /> Eliminar
                      </button>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </section>

      <Footer />

      {modalAbierto && (
        <div className="modal-overlay" onClick={(e) => e.target === e.currentTarget && cerrarModal()}>
          <div className="modal-box">
            <h2>{editandoId ? "Editar rubro" : "Crear rubro"}</h2>
            <form onSubmit={handleGuardar}>
              <div className="form-group">
                <label>Nombre</label>
                <input
                  name="nombre"
                  value={form.nombre}
                  onChange={handleFormChange}
                  maxLength={80}
                  placeholder="Ej: Cerámica"
                  required
                />
              </div>

              <div className="form-group">
                <label>Descripción</label>
                <textarea
                  name="descripcion"
                  value={form.descripcion}
                  onChange={handleFormChange}
                  maxLength={1500}
                  rows={5}
                  placeholder="Cuenta en qué consiste el rubro"
                />
              </div>

              <div className="form-group">
                <label>Imagen (opcional)</label>
                <div className="file-upload-container">
                  <label className="custom-file-upload">
                    Subir Imagen
                    <input
                      type="file"
                      accept="image/jpeg,image/png,image/webp"
                      onChange={handleFileChange}
                      style={{ display: "none" }}
                    />
                  </label>
                  <span className="file-upload-name">
                    {imagenArchivo
                      ? imagenArchivo.name
                      : editandoId
                        ? "Se mantiene la imagen actual"
                        : "Ningún archivo seleccionado"}
                  </span>
                </div>
              </div>

              <div className="form-group">
                <label>Residentes y talleristas que trabajan aquí</label>
                {artistasDisponibles.length === 0 ? (
                  <p className="artistas-vacio">No hay residentes ni talleristas registrados todavía.</p>
                ) : (
                  <div className="artistas-checklist">
                    {artistasDisponibles.map((a) => (
                      <label key={a.id_usuario} className="artista-check">
                        <input
                          type="checkbox"
                          checked={artistasElegidos.includes(a.id_usuario)}
                          onChange={() => toggleArtista(a.id_usuario)}
                        />
                        <span>{a.nombre} {a.apellido}</span>
                        <small>@{a.nombre_usuario}</small>
                      </label>
                    ))}
                  </div>
                )}
              </div>

              <div className="modal-actions">
                <button type="button" className="btn-ghost" onClick={cerrarModal}>Cancelar</button>
                <button type="submit" className="btn-primary" disabled={guardando}>
                  {guardando ? "Guardando..." : "Guardar"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
      {modalRecorte}
    </div>
  );
};

export default Inicio;