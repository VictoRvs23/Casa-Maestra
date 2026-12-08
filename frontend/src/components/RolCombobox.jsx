import React, { useEffect, useId, useRef, useState } from "react";
import { ChevronDown } from "@sketchicon/lucide";
import Icono from "./Icono.jsx";

export default function RolCombobox({ value, onChange, roles, estilos, disabled = false, labelId }) {
  const [abierto, setAbierto] = useState(false);
  const [activo, setActivo] = useState(0);
  const raiz = useRef(null);
  const idLista = useId();

  const indiceActual = Math.max(0, roles.indexOf(value));

  useEffect(() => {
    if (!abierto) return;
    const fuera = (e) => raiz.current && !raiz.current.contains(e.target) && setAbierto(false);
    document.addEventListener("mousedown", fuera);
    return () => document.removeEventListener("mousedown", fuera);
  }, [abierto]);

  const abrir = () => {
    if (disabled) return;
    setActivo(indiceActual);
    setAbierto(true);
  };

  const elegir = (rol) => {
    onChange(rol);
    setAbierto(false);
  };

  const teclado = (e) => {
    if (disabled) return;
    if (!abierto) {
      if (["ArrowDown", "ArrowUp", "Enter", " "].includes(e.key)) {
        e.preventDefault();
        abrir();
      }
      return;
    }
    if (e.key === "ArrowDown") {
      e.preventDefault();
      setActivo((i) => Math.min(roles.length - 1, i + 1));
    } else if (e.key === "ArrowUp") {
      e.preventDefault();
      setActivo((i) => Math.max(0, i - 1));
    } else if (e.key === "Enter" || e.key === " ") {
      e.preventDefault();
      elegir(roles[activo]);
    } else if (e.key === "Escape") {
      e.preventDefault();
      e.stopPropagation();
      setAbierto(false);
    } else if (e.key === "Tab") {
      setAbierto(false);
    }
  };

  const info = (rol) => estilos[rol] || { label: rol, cls: "rol-cliente" };

  return (
    <div className={`rol-combo ${disabled ? "deshabilitado" : ""}`} ref={raiz}>
      <button
        type="button"
        className="rol-combo-btn"
        role="combobox"
        aria-haspopup="listbox"
        aria-expanded={abierto}
        aria-controls={idLista}
        aria-labelledby={labelId}
        disabled={disabled}
        onClick={() => (abierto ? setAbierto(false) : abrir())}
        onKeyDown={teclado}
      >
        <span className={`rol-pill ${info(value).cls}`}>{info(value).label}</span>
        <span className="rol-combo-flecha"><Icono icon={ChevronDown} size={18} /></span>
      </button>

      {abierto && (
        <ul className="rol-combo-lista" id={idLista} role="listbox" aria-labelledby={labelId}>
          {roles.map((rol, i) => (
            <li
              key={rol}
              role="option"
              aria-selected={rol === value}
              className={`rol-combo-op ${i === activo ? "activo" : ""} ${rol === value ? "elegido" : ""}`}
              onMouseEnter={() => setActivo(i)}
              onMouseDown={(e) => e.preventDefault()}
              onClick={() => elegir(rol)}
            >
              <span className={`rol-pill ${info(rol).cls}`}>{info(rol).label}</span>
              {rol === value && <span className="rol-combo-marca">Actual</span>}
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}