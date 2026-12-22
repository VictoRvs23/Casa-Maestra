import React, { useEffect, useState } from "react";
import { Link, useParams } from "react-router-dom";
import Navbar from "../components/Navbar.jsx";
import Footer from "../components/Footer.jsx";
import { getRubro, getImagenUrl } from "../services/rubro.services.js";
import { getAvatarUrl } from "../services/usuario.services.js";
import { ArrowLeft } from "@sketchicon/lucide";
import Icono from "../components/Icono.jsx";
import "../styles/Rubro.css";

const iniciales = (a) =>
  `${a.nombre?.[0] || ""}${a.apellido?.[0] || ""}`.toUpperCase() || "?";

export default function Rubro() {
  const { id_rubro } = useParams();
  const [rubro, setRubro] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  useEffect(() => {
    let cancelado = false;
    setLoading(true);
    setError(null);

    getRubro(id_rubro)
      .then((data) => !cancelado && setRubro(data))
      .catch((err) => {
        if (cancelado) return;
        console.error(err);
        setError(
          err.response?.status === 404
            ? "Este rubro no existe o fue eliminado."
            : "No se pudo cargar el rubro."
        );
      })
      .finally(() => !cancelado && setLoading(false));

    return () => {
      cancelado = true;
    };
  }, [id_rubro]);

  const imagen = rubro ? getImagenUrl(rubro.imagen) : null;

  return (
    <div className="rubro-page">
      <Navbar />

      <div className="rubro-wrap">
        <Link to="/" className="rubro-volver" aria-label="Volver a los rubros" title="Volver a los rubros">
          <Icono icon={ArrowLeft} size={18} />
        </Link>

        {loading && <p className="estado-msg">Cargando rubro...</p>}
        {!loading && error && <p className="estado-msg estado-error">{error}</p>}

        {!loading && rubro && (
          <>
            <div
              className="rubro-banner"
              style={imagen ? { backgroundImage: `url(${imagen})` } : undefined}
              role="img"
              aria-label={rubro.nombre}
            />

            <h1 className="rubro-titulo">{rubro.nombre}</h1>

            <section className="rubro-seccion">
              <h2>Sobre el rubro</h2>
              <p className="rubro-descripcion">
                {rubro.descripcion || "Pronto compartiremos más información sobre este rubro."}
              </p>
            </section>

            <section className="rubro-seccion">
              <h2>Residentes y talleristas</h2>
              {rubro.artistas.length === 0 ? (
                <p className="rubro-descripcion">Aún no hay residentes ni talleristas asignados a este rubro.</p>
              ) : (
                <div className="artistas-grid">
                  {rubro.artistas.map((a) => (
                    <div className="artista-card" key={a.id_usuario}>
                      {a.avatar ? (
                        <img
                          src={getAvatarUrl(a.avatar)}
                          alt={`${a.nombre} ${a.apellido}`}
                          className="artista-avatar"
                        />
                      ) : (
                        <div className="artista-avatar artista-avatar-iniciales">{iniciales(a)}</div>
                      )}
                      <h3>{a.nombre} {a.apellido}</h3>
                      <p>@{a.nombre_usuario}</p>
                    </div>
                  ))}
                </div>
              )}
            </section>
          </>
        )}
      </div>

      <Footer />
    </div>
  );
}