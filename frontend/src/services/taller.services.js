import api from "./api";

const SERVER_ORIGIN = (import.meta.env.VITE_API_URL || "http://localhost:3000/api").replace(/\/api\/?$/, "");

export const getImagenUrl = (rutaImagen) => {
  if (!rutaImagen) return null;
  if (rutaImagen.startsWith("http")) return rutaImagen;
  return `${SERVER_ORIGIN}${rutaImagen}`;
};

export const getTalleres = async ({ tipo_arriendo = "", capacidad = "", busqueda = "", page = 1, limit = 12 } = {}) => {
  const params = { page, limit };
  if (tipo_arriendo) params.tipo_arriendo = tipo_arriendo;
  if (busqueda) params.busqueda = busqueda;

  const { data } = await api.get("/talleres", { params });

  if (capacidad) {
    data.talleres = data.talleres.filter((e) => e.capacidad >= Number(capacidad));
  }

  return data;
};

export const getTaller = async (id_taller) => {
  const { data } = await api.get(`/talleres/${id_taller}`);
  return data;
};

export const createTaller = async (formData) => {
  const { data } = await api.post("/talleres", formData, {
    headers: { "Content-Type": "multipart/form-data" },
  });
  return data;
};

export const updateTaller = async (id_taller, formData) => {
  const { data } = await api.put(`/talleres/${id_taller}`, formData, {
    headers: { "Content-Type": "multipart/form-data" },
  });
  return data;
};

export const deleteTaller = async (id_taller) => {
  const { data } = await api.delete(`/talleres/${id_taller}`);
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