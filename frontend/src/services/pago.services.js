import api from "./api";

export const getMisPagos = async () => (await api.get("/pagos/mios")).data;

export const enviarComprobante = async (id_pago, archivo) => {
  const form = new FormData();
  form.append("comprobante", archivo);
  return (await api.post(`/pagos/${id_pago}/comprobante`, form)).data;
};

export const iniciarWebpay = async (id_pago) => (await api.post(`/pagos/${id_pago}/webpay`)).data;

export const enviarAWebpay = ({ url, token }) => {
  const form = document.createElement("form");
  form.method = "POST";
  form.action = url;
  const campo = document.createElement("input");
  campo.type = "hidden";
  campo.name = "token_ws";
  campo.value = token;
  form.appendChild(campo);
  document.body.appendChild(form);
  form.submit();
};

export const getPagosAdmin = async (params) => (await api.get("/pagos", { params })).data;
export const descargarInforme = async (mes) => {
  const { data } = await api.get("/pagos/informe", { params: { mes }, responseType: "blob" });
  const url = URL.createObjectURL(data);
  const enlace = document.createElement("a");
  enlace.href = url;
  enlace.download = `informe-pagos-${mes}.pdf`;
  document.body.appendChild(enlace);
  enlace.click();
  enlace.remove();
  setTimeout(() => URL.revokeObjectURL(url), 60000);
};
export const getResumenPagos = async () => (await api.get("/pagos/resumen")).data;
export const getAsignaciones = async () => (await api.get("/pagos/asignaciones")).data;
export const getOpcionesAsignacion = async () => (await api.get("/pagos/opciones-asignacion")).data;
export const asignarTaller = async (datos) => (await api.post("/pagos/asignaciones", datos)).data;
export const modificarAsignacion = async (id, datos) => (await api.patch(`/pagos/asignaciones/${id}`, datos)).data;
export const terminarAsignacion = async (id) => (await api.delete(`/pagos/asignaciones/${id}`)).data;
export const revisarPago = async (id_pago, datos) => (await api.patch(`/pagos/${id_pago}/revision`, datos)).data;

export const abrirArchivoPago = async (ruta) => {
  const ventana = window.open("", "_blank");
  try {
    const { data } = await api.get(ruta, { responseType: "blob" });
    const url = URL.createObjectURL(data);
    if (ventana) ventana.location.href = url;
    else window.location.href = url;
    setTimeout(() => URL.revokeObjectURL(url), 60000);
  } catch (error) {
    if (ventana) ventana.close();
    throw error;
  }
};