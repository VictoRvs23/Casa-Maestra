import api from "./api";

export const loginService = async (credenciales) => {
  try {
    const response = await api.post("/auth/login", credenciales);
    return response.data;
  } catch (error) {
    throw error.response?.data?.message || "Error al iniciar sesión";
  }
};

export const renovarSesionService = async () => {
  const response = await api.get("/auth/sesion");
  return response.data;
};

export const registroService = async (datosUsuario) => {
  try {
    const response = await api.post("/auth/registro", datosUsuario);
    return response.data;
  } catch (error) {
    throw error.response?.data?.message || "Error al registrar usuario";
  }
};

export const olvideClaveService = async (email) => {
  try {
    const response = await api.post("/auth/olvide-clave", { email });
    return response.data;
  } catch (error) {
    throw error.response?.data?.message || "No se pudo enviar la solicitud";
  }
};

export const restablecerClaveService = async (token, contraseña) => {
  try {
    const response = await api.post("/auth/restablecer-clave", { token, contraseña });
    return response.data;
  } catch (error) {
    throw error.response?.data?.message || "No se pudo cambiar la contraseña";
  }
};