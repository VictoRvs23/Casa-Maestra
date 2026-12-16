import React, { useCallback, useEffect, useRef, useState } from "react";
import { useAlerta } from "../context/AlertaContext.jsx";
import { getImagenUrl } from "../services/taller.services.js";

const TIPOS = ["image/jpeg", "image/png", "image/webp"];

export default function GaleriaAdmin({ idTaller, recortar, api, onCambio }) {
  const { alerta, confirmar } = useAlerta();
  const [extras, setExtras] = useState([]);
  const [maximo, setMaximo] = useState(5);
  const [ocupado, setOcupado] = useState(false);
  const entrada = useRef(null);

  const aplicar = useCallback(
    (datos) => {
      setExtras(datos.extras || []);
      if (datos.maximo_extras) setMaximo(datos.maximo_extras);
      if (onCambio) onCambio(datos.imagenes || []);
    },
    [onCambio]
  );

  useEffect(() => {
    let activo = true;
    api.listar(idTaller)
      .then((datos) => {
        if (activo) aplicar(datos);
      })
      .catch((err) => console.error(err));
    return () => {
      activo = false;
    };
  }, [idTaller, api, aplicar]);

  const elegir = async (e) => {
    const archivo = e.target.files?.[0];
    e.target.value = "";
    if (!archivo) return;

    if (!TIPOS.includes(archivo.type)) {
      alerta("Solo se permiten imágenes JPG, PNG o WEBP.", { tipo: "advertencia" });
      return;
    }

    const recortada = await recortar(archivo, {
      aspect: 4 / 3,
      anchoSalida: 1200,
      titulo: "Ajusta la foto adicional",
    });
    if (!recortada) return;

    setOcupado(true);
    try {
      aplicar(await api.subir(idTaller, recortada));
      alerta("La foto se agregó correctamente.", { tipo: "exito" });
    } catch (err) {
      console.error(err);
      alerta(err.response?.data?.message || "No se pudo subir la foto.", { tipo: "error" });
    } finally {
      setOcupado(false);
    }
  };

  const quitar = async (foto) => {
    const ok = await confirmar("¿Quitar esta foto del taller?", { textoConfirmar: "Quitar" });
    if (!ok) return;

    setOcupado(true);
    try {
      aplicar(await api.eliminar(idTaller, foto.id_imagen));
    } catch (err) {
      console.error(err);
      alerta(err.response?.data?.message || "No se pudo quitar la foto.", { tipo: "error" });
    } finally {
      setOcupado(false);
    }
  };

  const llena = extras.length >= maximo;

  return (
    <div className="form-group galeria-admin">
      <label>Fotos adicionales ({extras.length}/{maximo})</label>

      <div className="galeria-admin-lista">
        {extras.map((foto, i) => (
          <div className="galeria-admin-foto" key={foto.id_imagen}>
            <div
              className="galeria-admin-img"
              style={{ backgroundImage: `url(${getImagenUrl(foto.ruta)})` }}
              role="img"
              aria-label={`Foto adicional ${i + 1}`}
            />
            <button
              type="button"
              className="galeria-admin-quitar"
              aria-label={`Quitar foto adicional ${i + 1}`}
              disabled={ocupado}
              onClick={() => quitar(foto)}
            >
              ×
            </button>
          </div>
        ))}

        {!llena && (
          <button
            type="button"
            className="galeria-admin-mas"
            disabled={ocupado}
            onClick={() => entrada.current?.click()}
          >
            {ocupado ? "..." : "+ Agregar"}
          </button>
        )}
      </div>

      <input
        ref={entrada}
        type="file"
        accept="image/jpeg,image/png,image/webp"
        onChange={elegir}
        style={{ display: "none" }}
      />

      <small className="galeria-admin-nota">
        Las fotos adicionales se guardan al instante. La foto principal es la de arriba.
      </small>
    </div>
  );
}