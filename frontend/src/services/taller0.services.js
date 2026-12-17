import api from "./api";

const SERVER_ORIGIN = (import.meta.env.VITE_API_URL || "http://localhost:3000/api").replace(/\/api\/?$/, "");

export const getImagenUrl = (ruta) => {
  if (!ruta) return null;
  if (ruta.startsWith("http")) return ruta;
  return `${SERVER_ORIGIN}${ruta}`;
};

export const getTaller0 = async () => {
  const { data } = await api.get("/taller0");
  return data;
};

export const getDisponibilidad = async (mes) => {
  const { data } = await api.get("/taller0/disponibilidad", { params: { mes } });
  return data;
};

export const reservarTaller0 = async (payload) => {
  const { data } = await api.post("/taller0/reservas", payload);
  return data;
};

export const editarTaller0 = async (id_taller, formData) => {
  const { data } = await api.put(`/talleres/${id_taller}`, formData, {
    headers: { "Content-Type": "multipart/form-data" },
  });
  return data;
};

export const getAgenda = async (id_taller) => {
  const { data } = await api.get(`/talleres/${id_taller}/agenda`);
  return data;
};

export const updateAgenda = async (id_taller, bloques) => {
  const { data } = await api.put(`/talleres/${id_taller}/agenda`, { bloques });
  return data;
};

export const getReservas = async (params) => {
  const { data } = await api.get("/reservas", { params });
  return data;
};

export const getMisReservas = async () => {
  const { data } = await api.get("/reservas/mias");
  return data;
};

export const cancelarReserva = async (id_reserva) => {
  const { data } = await api.delete(`/reservas/${id_reserva}`);
  return data;
};

export const hoyEnChile = () =>
  new Intl.DateTimeFormat("en-CA", {
    timeZone: "America/Santiago",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(new Date());

export const getImagenesTaller = async (id_taller) => {
  const { data } = await api.get(`/talleres/${id_taller}/imagenes`);
  return data;
};

export const subirImagenTaller = async (id_taller, archivo) => {
  const formData = new FormData();
  formData.append("imagen", archivo);
  const { data } = await api.post(`/talleres/${id_taller}/imagenes`, formData, {
    headers: { "Content-Type": "multipart/form-data" },
  });
  return data;
};

export const eliminarImagenTaller = async (id_taller, id_imagen) => {
  const { data } = await api.delete(`/talleres/${id_taller}/imagenes/${id_imagen}`);
  return data;
};