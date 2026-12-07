import React, { useCallback, useState } from "react";
import AvatarCropper from "../components/perfil/AvatarCropper.jsx";

export default function useRecorteImagen() {
  const [recorte, setRecorte] = useState(null);

  const recortar = useCallback(
    (archivo, config = {}) =>
      new Promise((resolver) => {
        setRecorte({
          src: URL.createObjectURL(archivo),
          config: {
            aspect: 4 / 3,
            anchoSalida: 1200,
            circular: false,
            titulo: "Ajusta tu imagen",
            ...config,
          },
          nombre: archivo.name.replace(/\.[^.]+$/, "") || "imagen",
          resolver,
        });
      }),
    []
  );

  const cerrar = (resultado) => {
    if (!recorte) return;
    URL.revokeObjectURL(recorte.src);
    recorte.resolver(resultado);
    setRecorte(null);
  };

  const modalRecorte = recorte ? (
    <AvatarCropper
      imageSrc={recorte.src}
      aspect={recorte.config.aspect}
      anchoSalida={recorte.config.anchoSalida}
      titulo={recorte.config.titulo}
      circular={recorte.config.circular}
      textoConfirmar="Usar imagen"
      onCancel={() => cerrar(null)}
      onConfirm={(blob) => cerrar(new File([blob], `${recorte.nombre}.jpg`, { type: "image/jpeg" }))}
    />
  ) : null;

  return { recortar, modalRecorte };
}