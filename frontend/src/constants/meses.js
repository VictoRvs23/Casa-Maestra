export const MESES = [
  "enero", "febrero", "marzo", "abril", "mayo", "junio",
  "julio", "agosto", "septiembre", "octubre", "noviembre", "diciembre",
];

export const nombreMes = (mes) => `${MESES[Number(mes.slice(5, 7)) - 1]} ${mes.slice(0, 4)}`;
export const mesCorto = (mes) => MESES[Number(mes.slice(5, 7)) - 1].slice(0, 3);
export const mesNombreLargo = (mes) => {
  const n = nombreMes(mes);
  return n.charAt(0).toUpperCase() + n.slice(1);
};
export const sumarMeses = (mes, n) => {
  const total = Number(mes.slice(0, 4)) * 12 + (Number(mes.slice(5, 7)) - 1) + n;
  return `${Math.floor(total / 12)}-${String((total % 12) + 1).padStart(2, "0")}`;
};
export const plata = (n) => `$${Number(n).toLocaleString("es-CL")}`;