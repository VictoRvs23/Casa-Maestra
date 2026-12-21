import api from "./api";

const MESES = ["ene", "feb", "mar", "abr", "may", "jun", "jul", "ago", "sep", "oct", "nov", "dic"];

const fechaDe = (f) => new Date(`${String(f).slice(0, 10)}T12:00:00`);

const larga = (f, conDia = true) =>
  fechaDe(f).toLocaleDateString("es-CL", {
    weekday: conDia ? "long" : undefined,
    day: "numeric",
    month: "long",
    year: "numeric",
  });

export const diaMesEvento = (f) => ({ dia: String(fechaDe(f).getDate()).padStart(2, "0"), mes: MESES[fechaDe(f).getMonth()] });

export const rangoEvento = (e) => {
  if (e.estado === "aplazado") return "Nueva fecha por confirmar";
  if (!e.multi_dia) {
    const t = larga(e.fecha_inicio);
    return t.charAt(0).toUpperCase() + t.slice(1);
  }
  const a = fechaDe(e.fecha_inicio);
  const b = fechaDe(e.fecha_fin);
  if (a.getMonth() === b.getMonth() && a.getFullYear() === b.getFullYear()) {
    return `${a.getDate()} al ${larga(e.fecha_fin, false)}`;
  }
  return `${larga(e.fecha_inicio, false)} al ${larga(e.fecha_fin, false)}`;
};

export const horarioEvento = (e) => `${e.hora_inicio} a ${e.hora_fin}${e.multi_dia ? " cada día" : ""}`;

export const ETIQUETA_ESTADO_EVENTO = {
  proximamente: "Próximamente",
  aplazado: "Aplazado",
  terminado: "Terminado",
};

export const getEventos = async () => {
  const { data } = await api.get("/eventos");
  return data.eventos;
};

export const getEvento = async (id_evento) => {
  const { data } = await api.get(`/eventos/${id_evento}`);
  return data;
};

export const crearEvento = async (formData) => {
  const { data } = await api.post("/eventos", formData);
  return data;
};

export const actualizarEvento = async (id_evento, formData) => {
  const { data } = await api.put(`/eventos/${id_evento}`, formData);
  return data;
};

export const eliminarEvento = async (id_evento) => {
  const { data } = await api.delete(`/eventos/${id_evento}`);
  return data;
};

const aFormaGaleria = (data) => ({
  extras: data.galeria,
  maximo_extras: data.maximo_galeria,
  imagenes: data.galeria,
});

export const getGaleriaEvento = async (id_evento) => {
  const { data } = await api.get(`/eventos/${id_evento}/imagenes`);
  return aFormaGaleria(data);
};

export const subirFotoEvento = async (id_evento, archivo) => {
  const formData = new FormData();
  formData.append("imagen", archivo);
  const { data } = await api.post(`/eventos/${id_evento}/imagenes`, formData);
  return aFormaGaleria(data);
};

export const eliminarFotoEvento = async (id_evento, id_imagen) => {
  const { data } = await api.delete(`/eventos/${id_evento}/imagenes/${id_imagen}`);
  return aFormaGaleria(data);
};

export const crearSolicitudExpositor = async (payload) => {
  const { data } = await api.post("/eventos/solicitudes", payload);
  return data;
};

export const getMisSolicitudesExpositor = async () => {
  const { data } = await api.get("/eventos/solicitudes/mias");
  return data;
};

export const cancelarSolicitudExpositor = async (id_solicitud) => {
  const { data } = await api.delete(`/eventos/solicitudes/${id_solicitud}`);
  return data;
};

export const getSolicitudesExpositor = async ({ estado = "pendiente", page = 1, limit = 10 } = {}) => {
  const { data } = await api.get("/eventos/solicitudes", { params: { estado, page, limit } });
  return data;
};

export const resolverSolicitudExpositor = async (id_solicitud, payload) => {
  const { data } = await api.put(`/eventos/solicitudes/${id_solicitud}`, payload);
  return data;
};