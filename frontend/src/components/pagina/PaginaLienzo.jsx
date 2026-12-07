import React from "react";
import { FUENTES, FUENTE_POR_DEFECTO, textoSobre, detalleLegible } from "../../constants/paginaEstilos.js";
import { getImagenUrl } from "../../services/pagina.services.js";
import "../../styles/pagina/PaginaLienzo.css";

export default function PaginaLienzo({
  estilo,
  nombre,
  descripcion,
  avatarUrl,
  iniciales,
  editor = false,
  accionPortada = null,
  accionAvatar = null,
  onAgendar,
  mostrarAgendar = true,
  onCambiarNombre,
  onCambiarDescripcion,
  onSeguir,
  siguiendo = false,
  seguidores = null,
  children,
}) {
  const fuente = FUENTES[estilo.fuente] || FUENTES[FUENTE_POR_DEFECTO];
  const portada = getImagenUrl(estilo.portada);
  const Titulo = editor ? "h3" : "h1";
  
  const detalle = detalleLegible(estilo.color_acento, estilo.color_fondo);

  const variables = {
    "--acento": estilo.color_acento,
    "--texto-acento": textoSobre(estilo.color_acento),
    "--detalle": detalle,
    "--texto-detalle": textoSobre(detalle),
    "--fondo-pagina": estilo.color_fondo,
    "--texto-pagina": textoSobre(estilo.color_fondo),
    fontFamily: fuente.family,
  };

  return (
    <div className={`pagina-lienzo ${editor ? "pagina-lienzo-editor" : ""}`} style={variables}>
      <div className="pagina-portada" style={portada ? { backgroundImage: `url(${portada})` } : undefined}>
        {accionPortada}
      </div>

      <div className="pagina-cuerpo">
        <div className="pagina-cabecera">
          <div className="pagina-avatar-wrap">
            {avatarUrl ? (
              <img src={avatarUrl} alt={`Foto de ${nombre}`} className="pagina-avatar pagina-avatar-img" />
            ) : (
              <div className="pagina-avatar">{iniciales}</div>
            )}
            {accionAvatar}
          </div>

          <div className="pagina-identidad">
            {onCambiarNombre ? (
              <input
                type="text"
                className="pagina-nombre pagina-nombre-input"
                aria-label="Nombre artístico"
                placeholder="Tu nombre artístico"
                maxLength={80}
                value={nombre}
                onChange={(e) => onCambiarNombre(e.target.value)}
              />
            ) : (
              <Titulo className="pagina-nombre">{nombre}</Titulo>
            )}
            {onCambiarDescripcion ? (
              <input
                type="text"
                className="pagina-categoria pagina-categoria-input"
                aria-label="Descripción corta"
                placeholder="Descripción corta (ej: Piercings y Tatuajes)"
                maxLength={150}
                value={descripcion}
                onChange={(e) => onCambiarDescripcion(e.target.value)}
              />
            ) : (
              descripcion && <p className="pagina-categoria">{descripcion}</p>
            )}
            {seguidores !== null && (
              <p className="pagina-seguidores">
                {seguidores} {seguidores === 1 ? "seguidor" : "seguidores"}
              </p>
            )}
          </div>

          <div className="pagina-acciones-wrap">
            <div className="pagina-acciones">
              {mostrarAgendar && (
                <button type="button" className="pagina-btn pagina-btn-lleno" onClick={onAgendar} disabled={!onAgendar}>
                  Agendar
                </button>
              )}
              <button
                type="button"
                className={`pagina-btn pagina-btn-borde ${siguiendo ? "siguiendo" : ""}`}
                onClick={onSeguir}
                disabled={!onSeguir}
                aria-pressed={siguiendo}
              >
                {siguiendo ? "✓ Siguiendo" : "Seguir"}
              </button>
            </div>
          </div>
        </div>

        <div className="pagina-bloques">{children}</div>
      </div>
    </div>
  );
}