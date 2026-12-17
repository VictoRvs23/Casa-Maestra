import React, { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import Navbar from "../components/Navbar.jsx";
import Footer from "../components/Footer.jsx";
import Icono from "../components/Icono.jsx";
import { useAuth } from "../context/AuthContext";
import { useAlerta } from "../context/AlertaContext.jsx";
import CarruselImagenes from "../components/CarruselImagenes.jsx";
import GaleriaAdmin from "../components/GaleriaAdmin.jsx";
import useRecorteImagen from "../hooks/useRecorteImagen.jsx";
import {
  getTaller0,
  editarTaller0,
  getImagenUrl,
  getImagenesTaller,
  subirImagenTaller,
  eliminarImagenTaller,
} from "../services/taller0.services.js";
import { User, Pencil, Ruler, CircleCheck, CircleX } from "@sketchicon/lucide";

import "../styles/Taller.css";
import "../styles/Taller0.css";
import "../styles/TallerDetalle.css";

const GESTORES = ["Admin", "Fundador/a"];

const API_GALERIA = {
  listar: getImagenesTaller,
  subir: subirImagenTaller,
  eliminar: eliminarImagenTaller,
};

const numero = (v) => Number(v).toLocaleString("es-CL", { maximumFractionDigits: 2 });

export default function Taller0() {
  const { user } = useAuth();
  const { alerta } = useAlerta();
  const { recortar, modalRecorte } = useRecorteImagen();
  const navigate = useNavigate();

  const [taller, setTaller] = useState(null);
  const [fotos, setFotos] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  const [form, setForm] = useState(null);
  const [imagen, setImagen] = useState(null);
  const [guardando, setGuardando] = useState(false);

  const esGestor = GESTORES.includes(user?.rol);

  useEffect(() => {
    getTaller0()
      .then((t) => {
        setTaller(t);
        setFotos(t.imagen ? [{ ruta: t.imagen }] : []);
        getImagenesTaller(t.id_taller)
          .then((datos) => setFotos(datos.imagenes))
          .catch((err) => console.error(err));
      })
      .catch((err) => {
        console.error(err);
        setError(err.response?.data?.message || "No se pudo cargar el Taller 0.");
      })
      .finally(() => setLoading(false));
  }, []);

  const abrirEdicion = () => {
    setImagen(null);
    setForm({
      descripcion: taller.descripcion || "",
      capacidad: String(taller.capacidad),
      ancho_metros: String(Number(taller.ancho_metros)),
      largo_metros: String(Number(taller.largo_metros)),
      precio: String(taller.precio),
      disponible: taller.disponible,
    });
  };

  const handleGuardar = async (e) => {
    e.preventDefault();
    setGuardando(true);

    const fd = new FormData();
    fd.append("descripcion", form.descripcion);
    fd.append("capacidad", form.capacidad);
    fd.append("ancho_metros", form.ancho_metros);
    fd.append("largo_metros", form.largo_metros);
    fd.append("precio", form.precio);
    fd.append("disponible", form.disponible);
    if (imagen) fd.append("imagen", imagen);

    try {
      const { taller: actualizado } = await editarTaller0(taller.id_taller, fd);
      setTaller(actualizado);
      getImagenesTaller(actualizado.id_taller)
        .then((datos) => setFotos(datos.imagenes))
        .catch((err) => console.error(err));
      setForm(null);
      alerta("El Taller 0 se actualizó correctamente.", { tipo: "exito" });
    } catch (err) {
      console.error(err);
      alerta(err.response?.data?.message || "No se pudo guardar la información.", { tipo: "error" });
    } finally {
      setGuardando(false);
    }
  };

  const elegirImagen = async (e) => {
    const archivo = e.target.files?.[0];
    if (!archivo) return;
    if (!["image/jpeg", "image/png", "image/webp"].includes(archivo.type)) {
      alerta("Solo se permiten imágenes JPG, PNG o WEBP.", { tipo: "advertencia" });
      e.target.value = "";
      return;
    }
    e.target.value = "";
    const recortada = await recortar(archivo, {
      aspect: 4 / 3,
      anchoSalida: 1200,
      titulo: "Ajusta la foto del Taller 0",
    });
    if (recortada) setImagen(recortada);
  };

  const set = (campo) => (e) => setForm({ ...form, [campo]: e.target.value });

  const irAAgenda = () => navigate("/taller0/agenda");

  return (
    <div className="talleres-page">
      <Navbar />

      <div className="talleres-wrap detalle-wrap">
        {loading && <p className="estado-msg">Cargando Taller 0...</p>}
        {!loading && error && <p className="estado-msg estado-error">{error}</p>}

        {!loading && taller && (
          <article className="taller-card detalle-card">
            <CarruselImagenes imagenes={fotos.map((f) => getImagenUrl(f.ruta))} alt="Taller 0">
              <span className={`estado-icono ${taller.disponible ? "libre" : "ocupado"}`}>
                {taller.disponible ? <Icono icon={CircleCheck} size={22} /> : <Icono icon={CircleX} size={22} />}
              </span>
            </CarruselImagenes>

            <div className="taller-info detalle-info">
              <h1 className="detalle-titulo">Taller 0</h1>

              <p className="taller-h-desc">
                {taller.descripcion || "Sala equipada para tu oficio, disponible por hora."}
              </p>

              <div className="taller-h-datos">
                <p>
                  <span className="ico"><Icono icon={User} size={18} /></span>
                  Hasta {taller.capacidad} {Number(taller.capacidad) === 1 ? "persona" : "personas"}
                </p>
                <p>
                  <span className="ico"><Icono icon={Ruler} size={18} /></span>
                  {numero(taller.ancho_metros)} x {numero(taller.largo_metros)} metros (
                  {numero(Number(taller.ancho_metros) * Number(taller.largo_metros))} m²)
                </p>
              </div>

              <div className="taller-footer">
                <span className="taller-precio">${numero(taller.precio)} / hora</span>
                <button className="reservar-btn" disabled={!taller.disponible} onClick={irAAgenda}>
                  Ver agenda
                </button>
              </div>

              <p className="e0-nota-card">
                {taller.disponible
                  ? "Confirmación inmediata si la hora está libre."
                  : "No acepta reservas por ahora."}
              </p>

              {esGestor && (
                <div className="admin-actions">
                  <button onClick={abrirEdicion}>
                    <Icono icon={Pencil} size={18} /> Editar
                  </button>
                  <button onClick={() => navigate("/taller0/horarios")}>Gestionar horarios</button>
                </div>
              )}
            </div>
          </article>
        )}
      </div>

      <Footer />

      {form && (
        <div className="modal-overlay" onClick={(e) => e.target === e.currentTarget && setForm(null)}>
          <div className="modal-box">
            <h2>Editar Taller 0</h2>
            <form onSubmit={handleGuardar}>
              <div className="form-group">
                <label>Descripción</label>
                <textarea rows={3} maxLength={1000} value={form.descripcion} onChange={set("descripcion")} />
              </div>

              <div className="form-row">
                <div className="form-group">
                  <label>Capacidad (personas)</label>
                  <input type="number" min="1" step="1" value={form.capacidad} onChange={set("capacidad")} required />
                </div>
                <div className="form-group">
                  <label>Precio por hora (CLP)</label>
                  <input type="number" min="0" step="500" value={form.precio} onChange={set("precio")} required />
                </div>
              </div>

              <div className="form-row">
                <div className="form-group">
                  <label>Ancho (m)</label>
                  <input type="number" min="0.5" step="0.1" value={form.ancho_metros} onChange={set("ancho_metros")} required />
                </div>
                <div className="form-group">
                  <label>Largo (m)</label>
                  <input type="number" min="0.5" step="0.1" value={form.largo_metros} onChange={set("largo_metros")} required />
                </div>
              </div>

              <div className="form-group">
                <label>Foto (opcional)</label>
                <div className="file-upload-container">
                  <label className="custom-file-upload">
                    Subir Imagen
                    <input
                      type="file"
                      accept="image/jpeg,image/png,image/webp"
                      onChange={elegirImagen}
                      style={{ display: "none" }}
                    />
                  </label>
                  <span className="file-upload-name">{imagen ? imagen.name : "Ningún archivo seleccionado"}</span>
                </div>
              </div>

              <GaleriaAdmin idTaller={taller.id_taller} recortar={recortar} api={API_GALERIA} onCambio={setFotos} />

              <label className="checkbox-row">
                <input
                  type="checkbox"
                  checked={form.disponible}
                  onChange={(e) => setForm({ ...form, disponible: e.target.checked })}
                />
                Aceptar reservas
              </label>

              <div className="modal-actions">
                <button type="button" className="btn-ghost" onClick={() => setForm(null)}>
                  Cancelar
                </button>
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
}