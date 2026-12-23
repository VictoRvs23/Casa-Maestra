import api from "./api";

export const TIPOS_ACTIVIDAD = [
  { id: "", label: "Todo" },
  { id: "cuentas", label: "Cuentas" },
  { id: "pagos", label: "Pagos" },
  { id: "reservas", label: "Reservas y arriendos" },
  { id: "eventos", label: "Eventos" },
  { id: "soporte", label: "Soporte" },
  { id: "seguridad", label: "Seguridad" },
];

export const ETIQUETA_TIPO = {
  cuentas: "Cuentas",
  pagos: "Pagos",
  reservas: "Reservas",
  eventos: "Eventos",
  soporte: "Soporte",
  seguridad: "Seguridad",
};

export const PERIODOS_ACTIVIDAD = [
  { id: "", label: "Todo el historial" },
  { id: "1", label: "Hoy" },
  { id: "7", label: "Últimos 7 días" },
  { id: "30", label: "Últimos 30 días" },
];

export const getResumenDashboard = async (dias = 7) => {
  const { data } = await api.get("/dashboard/resumen", { params: { dias } });
  return data;
};

const limpiar = ({ tipo, busqueda, dias, page, limit }) => {
  const params = {};
  if (tipo) params.tipo = tipo;
  if (busqueda) params.busqueda = busqueda;
  if (dias) params.dias = dias;
  if (page) params.page = page;
  if (limit) params.limit = limit;
  return params;
};

export const getActividad = async (filtros = {}) => {
  const { data } = await api.get("/dashboard/actividad", { params: limpiar(filtros) });
  return data;
};

export const exportarActividad = async (filtros = {}) => {
  const { page, limit, ...resto } = filtros;
  const { data } = await api.get("/dashboard/actividad/exportar", {
    params: limpiar(resto),
    responseType: "blob",
  });
  const url = URL.createObjectURL(data);
  const enlace = document.createElement("a");
  enlace.href = url;
  enlace.download = "registro-actividad.csv";
  document.body.appendChild(enlace);
  enlace.click();
  enlace.remove();
  URL.revokeObjectURL(url);
};

export const formatearFechaHora = (fecha) =>
  new Date(fecha).toLocaleString("es-CL", {
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });

export const hace = (fecha) => {
  const minutos = Math.floor((Date.now() - new Date(fecha).getTime()) / 60000);
  if (minutos < 1) return "ahora mismo";
  if (minutos < 60) return `hace ${minutos} min`;
  const horas = Math.floor(minutos / 60);
  if (horas < 24) return `hace ${horas} h`;
  const dias = Math.floor(horas / 24);
  if (dias === 1) return "ayer";
  if (dias < 7) return `hace ${dias} días`;
  return new Date(fecha).toLocaleDateString("es-CL", { day: "numeric", month: "short" });
};
