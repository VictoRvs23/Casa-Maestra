import { useLocation } from "react-router-dom";

export default function useVolver(rutaNormal) {
  const { state } = useLocation();
  const desdeDashboard = state?.desdeDashboard === true;
  return {
    desdeDashboard,
    destino: desdeDashboard ? "/dashboard" : rutaNormal,
    etiqueta: desdeDashboard ? "Volver al dashboard" : null,
    state,
  };
}