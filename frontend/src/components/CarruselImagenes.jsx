import React, { useEffect, useRef, useState } from "react";
import "../styles/Carrusel.css";

export default function CarruselImagenes({ imagenes = [], alt = "", children }) {
  const [actual, setActual] = useState(0);
  const inicioX = useRef(null);
  const total = imagenes.length;

  useEffect(() => {
    if (actual > total - 1) setActual(0);
  }, [total, actual]);

  const ir = (i) => setActual(((i % total) + total) % total);

  const alTeclear = (e) => {
    if (total < 2) return;
    if (e.key === "ArrowLeft") {
      e.preventDefault();
      ir(actual - 1);
    } else if (e.key === "ArrowRight") {
      e.preventDefault();
      ir(actual + 1);
    }
  };

  const alTocar = (e) => {
    inicioX.current = e.touches[0].clientX;
  };

  const alSoltar = (e) => {
    if (inicioX.current === null || total < 2) return;
    const diferencia = e.changedTouches[0].clientX - inicioX.current;
    inicioX.current = null;
    if (Math.abs(diferencia) < 40) return;
    ir(diferencia < 0 ? actual + 1 : actual - 1);
  };

  return (
    <div
      className="carrusel"
      tabIndex={total > 1 ? 0 : undefined}
      onKeyDown={alTeclear}
      role="group"
      aria-roledescription="carrusel"
      aria-label={`Fotos de ${alt}`}
    >
      <div
        className="taller-img detalle-img carrusel-marco"
        style={total === 1 ? { backgroundImage: `url(${imagenes[0]})` } : undefined}
        onTouchStart={alTocar}
        onTouchEnd={alSoltar}
      >
        {total > 1 && (
          <div className="carrusel-pista" style={{ transform: `translateX(-${actual * 100}%)` }}>
            {imagenes.map((url, i) => (
              <div
                className="carrusel-lamina"
                key={`${url}-${i}`}
                style={{ backgroundImage: `url(${url})` }}
                role="img"
                aria-label={`${alt}, foto ${i + 1} de ${total}`}
                aria-hidden={i !== actual}
              />
            ))}
          </div>
        )}

        {children}

        {total > 1 && (
          <>
            <button
              type="button"
              className="carrusel-flecha carrusel-anterior"
              aria-label="Foto anterior"
              onClick={() => ir(actual - 1)}
            >
              <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                <path d="M15 5l-7 7 7 7" />
              </svg>
            </button>
            <button
              type="button"
              className="carrusel-flecha carrusel-siguiente"
              aria-label="Foto siguiente"
              onClick={() => ir(actual + 1)}
            >
              <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                <path d="M9 5l7 7-7 7" />
              </svg>
            </button>
            <span className="carrusel-contador" aria-live="polite">
              {actual + 1} / {total}
            </span>
          </>
        )}
      </div>

      {total > 1 && (
        <ul className="carrusel-miniaturas" aria-label="Elegir foto">
          {imagenes.map((url, i) => (
            <li key={`${url}-${i}`}>
              <button
                type="button"
                className={i === actual ? "activa" : ""}
                style={{ backgroundImage: `url(${url})` }}
                aria-label={`Ver foto ${i + 1}`}
                aria-current={i === actual}
                onClick={() => setActual(i)}
              />
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}