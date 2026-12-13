import React, { useEffect, useState } from "react";
import { getResumenPagos, descargarInforme } from "../services/pago.services.js";
import { useAlerta } from "../context/AlertaContext.jsx";
import { plata } from "./Pagos.jsx";

const MESES_CORTOS = ["ene", "feb", "mar", "abr", "may", "jun", "jul", "ago", "sep", "oct", "nov", "dic"];
const MESES_LARGOS = ["enero", "febrero", "marzo", "abril", "mayo", "junio", "julio", "agosto", "septiembre", "octubre", "noviembre", "diciembre"];

const etiquetaMes = (mes) => `${MESES_CORTOS[Number(mes.slice(5)) - 1]} ${mes.slice(2, 4)}`;
const nombreMes = (mes) => `${MESES_LARGOS[Number(mes.slice(5)) - 1]} de ${mes.slice(0, 4)}`;

const corto = (n) => {
  if (n >= 1000000) return `$${(n / 1000000).toLocaleString("es-CL", { maximumFractionDigits: 1 })} M`;
  if (n >= 1000) return `$${(n / 1000).toLocaleString("es-CL", { maximumFractionDigits: 1 })} mil`;
  return `$${n}`;
};

const maximoRedondo = (max) => {
  if (max <= 0) return 100000;
  const base = 10 ** Math.floor(Math.log10(max));
  for (const m of [1, 2, 2.5, 5, 10]) {
    const paso = (m * base) / 4;
    if (paso * 4 >= max) return m * base;
  }
  return 10 * base;
};

const W = 640;
const H = 290;
const IZQ = 64;
const DER = 16;
const ARRIBA = 24;
const ABAJO = 34;
const ANCHO_BARRA = 26;
const HUECO = 2;
const RADIO = 4;

const rectRedondeado = (x, y, w, h, redondear) => {
  if (!redondear || h < RADIO) return `M${x},${y} h${w} v${h} h${-w} Z`;
  return `M${x},${y + h} V${y + RADIO} Q${x},${y} ${x + RADIO},${y} H${x + w - RADIO} Q${x + w},${y} ${x + w},${y + RADIO} V${y + h} Z`;
};

function Grafico({ serie }) {
  const [activo, setActivo] = useState(null);

  const ancho = W - IZQ - DER;
  const alto = H - ARRIBA - ABAJO;
  const max = maximoRedondo(Math.max(...serie.map((s) => s.total)));
  const ticks = [0, 1, 2, 3, 4].map((i) => (max / 4) * i);
  const y = (v) => ARRIBA + alto - (v / max) * alto;
  const ranura = ancho / serie.length;
  const ultimo = serie.length - 1;

  return (
    <div className="pg-grafico-caja">
      <svg viewBox={`0 0 ${W} ${H}`} className="pg-grafico-svg" role="img" aria-label="Ingresos confirmados por mes, separados entre talleres y Taller 0">
        {ticks.map((t) => (
          <g key={t}>
            <line x1={IZQ} x2={W - DER} y1={y(t)} y2={y(t)} className="pg-grafico-grilla" />
            <text x={IZQ - 10} y={y(t) + 4} textAnchor="end" className="pg-grafico-eje">{corto(t)}</text>
          </g>
        ))}

        {serie.map((s, i) => {
          const x = IZQ + ranura * i + (ranura - ANCHO_BARRA) / 2;
          const hTalleres = (s.talleres / max) * alto;
          const hTaller0 = (s.taller0 / max) * alto;
          const baseY = ARRIBA + alto;
          const yTalleres = baseY - hTalleres;
          const yTaller0 = yTalleres - hTaller0;
          const hay0 = s.taller0 > 0;
          return (
            <g key={s.mes}>
              {s.talleres > 0 && (
                <path d={rectRedondeado(x, yTalleres, ANCHO_BARRA, hTalleres, !hay0)} className="pg-serie-1" />
              )}
              {hay0 && (
                <path
                  d={rectRedondeado(x, yTaller0, ANCHO_BARRA, Math.max(hTaller0 - (s.talleres > 0 ? HUECO : 0), 1), true)}
                  className="pg-serie-2"
                />
              )}
              {i === ultimo && s.total > 0 && (
                <text x={x + ANCHO_BARRA / 2} y={y(s.total) - 8} textAnchor="middle" className="pg-grafico-valor">{corto(s.total)}</text>
              )}
              <text x={x + ANCHO_BARRA / 2} y={H - 12} textAnchor="middle" className="pg-grafico-eje">{etiquetaMes(s.mes)}</text>
              <rect
                x={IZQ + ranura * i}
                y={ARRIBA}
                width={ranura}
                height={alto + ABAJO - 8}
                fill="transparent"
                onMouseEnter={() => setActivo(i)}
                onMouseLeave={() => setActivo(null)}
                onFocus={() => setActivo(i)}
                onBlur={() => setActivo(null)}
                tabIndex={0}
                aria-label={`${nombreMes(s.mes)}: ${plata(s.total)}`}
              />
            </g>
          );
        })}
        <line x1={IZQ} x2={W - DER} y1={ARRIBA + alto} y2={ARRIBA + alto} className="pg-grafico-base" />
      </svg>

      {activo !== null && (
        <div
          className="pg-tooltip"
          style={{ left: `${((IZQ + ranura * (activo + 0.5)) / W) * 100}%` }}
          role="status"
        >
          <strong>{nombreMes(serie[activo].mes)}</strong>
          <span><em><i className="pg-punto pg-serie-1" />Talleres</em><b>{plata(serie[activo].talleres)}</b></span>
          <span><em><i className="pg-punto pg-serie-2" />Taller 0</em><b>{plata(serie[activo].taller0)}</b></span>
          <span className="pg-tooltip-total">Total <b>{plata(serie[activo].total)}</b></span>
        </div>
      )}
    </div>
  );
}

export default function ResumenPagos() {
  const [datos, setDatos] = useState(null);
  const [error, setError] = useState("");
  const [tabla, setTabla] = useState(false);
  const { alerta } = useAlerta();
  const [mesInforme, setMesInforme] = useState(new Date().toISOString().slice(0, 7));
  const [generando, setGenerando] = useState(false);

  const bajarInforme = async () => {
    setGenerando(true);
    try {
      await descargarInforme(mesInforme);
    } catch {
      alerta("No se pudo generar el informe.", { tipo: "error" });
    } finally {
      setGenerando(false);
    }
  };

  useEffect(() => {
    getResumenPagos()
      .then(setDatos)
      .catch((err) => setError(err.response?.data?.message || "No se pudo cargar el resumen."));
  }, []);

  if (error) return <p className="pg-estado-msg pg-error">{error}</p>;
  if (!datos) return <p className="pg-estado-msg">Cargando resumen...</p>;

  const { kpis, serie, vencidos } = datos;
  const hayDatos = serie.some((s) => s.total > 0);
  const tasa = kpis.cuotas_mes > 0 ? Math.round((kpis.cuotas_pagadas / kpis.cuotas_mes) * 100) : null;
  const delta =
    kpis.variacion === null ? "Sin datos del mes anterior" : `${kpis.variacion >= 0 ? "▲" : "▼"} ${Math.abs(kpis.variacion)}% vs mes anterior`;

  return (
    <>
      <div className="pg-kpis pg-kpis-3">
        <div className="pg-kpi">
          <span>Recaudado este mes</span>
          <strong>{plata(kpis.recaudado_mes)}</strong>
          <small>{delta}</small>
        </div>
        <div className="pg-kpi">
          <span>Por cobrar este mes</span>
          <strong>{plata(kpis.por_cobrar)}</strong>
          <small>{kpis.por_revisar} {kpis.por_revisar === 1 ? "comprobante por revisar" : "comprobantes por revisar"}</small>
        </div>
        <div className="pg-kpi vencido">
          <span>Vencido</span>
          <strong>{plata(kpis.vencido)}</strong>
          <small>{vencidos.length === 0 ? "Nada atrasado" : "Pagos atrasados"}</small>
        </div>
        <div className="pg-kpi">
          <span>Cuotas pagadas del mes</span>
          <strong>{tasa === null ? "—" : `${tasa}%`}</strong>
          <small>{kpis.cuotas_pagadas} de {kpis.cuotas_mes} cuotas</small>
        </div>
        <div className="pg-kpi">
          <span>Talleres ocupados</span>
          <strong>{kpis.talleres_ocupados} de {kpis.talleres_total}</strong>
          <small>Con un residente asignado</small>
        </div>
      </div>

      <section className="pg-panel">
        <div className="pg-grafico-cabecera">
          <div>
            <h2>Ingresos por mes</h2>
            <p className="pg-nota">Pagos confirmados en los últimos {serie.length} meses.</p>
          </div>
          <div className="pg-grafico-acciones">
            <ul className="pg-leyenda">
              <li><i className="pg-punto pg-serie-1" /> Talleres</li>
              <li><i className="pg-punto pg-serie-2" /> Taller 0</li>
            </ul>
            <button type="button" className="btn-ghost pg-mini" onClick={() => setTabla(!tabla)}>
              {tabla ? "Ver gráfico" : "Ver tabla"}
            </button>
          </div>
        </div>

        {!hayDatos ? (
          <p className="pg-nota">Todavía no hay pagos confirmados en estos meses.</p>
        ) : tabla ? (
          <div className="pg-tabla-wrap">
            <table className="pg-tabla">
              <thead>
                <tr><th>Mes</th><th>Talleres</th><th>Taller 0</th><th>Total</th></tr>
              </thead>
              <tbody>
                {serie.map((s) => (
                  <tr key={s.mes}>
                    <td>{nombreMes(s.mes)}</td>
                    <td>{plata(s.talleres)}</td>
                    <td>{plata(s.taller0)}</td>
                    <td>{plata(s.total)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <Grafico serie={serie} />
        )}
      </section>

      <section className="pg-panel pg-informe">
        <div>
          <h2>Informe mensual</h2>
          <p className="pg-nota">Descarga en PDF el historial completo de pagos de un mes: talleres, Taller 0 y totales.</p>
        </div>
        <div className="pg-informe-acciones">
          <input type="month" value={mesInforme} onChange={(e) => setMesInforme(e.target.value)} aria-label="Mes del informe" />
          <button type="button" className="btn-primary" onClick={bajarInforme} disabled={!mesInforme || generando}>
            {generando ? "Generando..." : "Descargar PDF"}
          </button>
        </div>
      </section>

      <section className="pg-panel">
        <h2>Pagos vencidos</h2>
        {vencidos.length === 0 ? (
          <p className="pg-nota">No hay pagos vencidos.</p>
        ) : (
          <div className="pg-tabla-wrap">
            <table className="pg-tabla">
              <thead>
                <tr><th>Residente</th><th>Taller</th><th>Monto</th><th>Venció</th><th>Atraso</th></tr>
              </thead>
              <tbody>
                {vencidos.map((v) => (
                  <tr key={v.id_pago}>
                    <td>{v.nombre}</td>
                    <td>{v.concepto}</td>
                    <td>{plata(v.monto)}</td>
                    <td>{v.vence_texto}</td>
                    <td>{v.dias_atraso} {v.dias_atraso === 1 ? "día" : "días"}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </>
  );
}