import api from "./api";

const SERVER_ORIGIN = (import.meta.env.VITE_API_URL || "http://localhost:3000/api").replace(/\/api\/?$/, "");

export const getImagenUrl = (rutaImagen) => {
  if (!rutaImagen) return null;
  if (rutaImagen.startsWith("http")) return rutaImagen;
  return `${SERVER_ORIGIN}${rutaImagen}`;
};

export const getRubros = async () => {
  const { data } = await api.get("/rubros");
  return data;
};

export const getRubro = async (id_rubro) => {
  const { data } = await api.get(`/rubros/${id_rubro}`);
  return data;
};

export const getArtistasDisponibles = async () => {
  const { data } = await api.get("/rubros/artistas-disponibles");
  return data;
};

export const createRubro = async (formData) => {
  const { data } = await api.post("/rubros", formData, {
    headers: { "Content-Type": "multipart/form-data" },
  });
  return data;
};

export const updateRubro = async (id_rubro, formData) => {
  const { data } = await api.put(`/rubros/${id_rubro}`, formData, {
    headers: { "Content-Type": "multipart/form-data" },
  });
  return data;
};

export const deleteRubro = async (id_rubro) => {
  const { data } = await api.delete(`/rubros/${id_rubro}`);
  return data;
};