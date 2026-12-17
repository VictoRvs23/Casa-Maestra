import { afterAll, beforeAll, describe, expect, it } from "vitest";
import request from "supertest";
import express from "express";
import jwt from "jsonwebtoken";
import indexRoutes from "../../routes/index.routes.js";
import { AppDataSource } from "../../config/configDb.js";
import { JWT_SECRET } from "../../config/configEnv.js";
import UsuarioEntity from "../../entities/usuario.entity.js";
import TallerEntity from "../../entities/taller.entity.js";
import { createTaller0 } from "../../config/InitTaller0.js";
import { ahoraEnChile } from "../../helpers/horarios.helper.js";
import { sumarMeses } from "../../helpers/meses.helper.js";

const app = express();
app.use(express.json());
app.use("/api", indexRoutes);

const firmar = (u) =>
  jwt.sign({ id_usuario: u.id_usuario, email: u.email, nombre: u.nombre, rol: u.rol }, JWT_SECRET, { expiresIn: "1h" });

const sufijo = Date.now();
const telefono = () => `9${String(Math.floor(Math.random() * 1e8)).padStart(8, "0")}`;

describe("Arriendo mensual de talleres - Pruebas de Integración", () => {
  const precio = 150000;
  const mesActual = ahoraEnChile().fecha.slice(0, 7);
  const mesInicio = sumarMeses(mesActual, 2);
  const mesesArrendados = [mesInicio, sumarMeses(mesInicio, 1), sumarMeses(mesInicio, 2)];

  let taller;
  let taller0;
  let dueño;
  let otro;
  let ajeno;
  let tokenDueño;
  let tokenOtro;
  let tokenAjeno;
  let idArriendo;

  const arrendar = (token, datos) =>
    request(app).post("/api/arriendos").set("Authorization", `Bearer ${token}`).send(datos);

  beforeAll(async () => {
    if (!AppDataSource.isInitialized) await AppDataSource.initialize();
    taller0 = await createTaller0();

    taller = await AppDataSource.getRepository(TallerEntity).save({
      nombre: `Taller arriendo ${sufijo}`,
      descripcion: "Creado por una prueba de integración",
      tipo_arriendo: "mensual",
      capacidad: 2,
      ancho_metros: 3,
      largo_metros: 4,
      precio,
      disponible: true,
    });

    const repo = AppDataSource.getRepository(UsuarioEntity);
    const crear = (nombre, rol) =>
      repo.save({
        nombre_usuario: `${nombre}_${sufijo}`,
        nombre,
        apellido: "Arriendo",
        email: `${nombre}.${sufijo}@ejemplo.com`,
        contraseña: "no-importa",
        telefono: telefono(),
        rol,
      });
    /* crear un arriendo directo es solo de Admin y Fundador/a; el cliente pasa por una solicitud */
    dueño = await crear("dueno", "Admin");
    otro = await crear("otro", "Admin");
    ajeno = await crear("ajeno", "Cliente");
    tokenDueño = firmar(dueño);
    tokenOtro = firmar(otro);
    tokenAjeno = firmar(ajeno);
  });

  afterAll(async () => {
    if (AppDataSource.isInitialized) {
      await AppDataSource.getRepository(TallerEntity).delete(taller.id_taller);
      await AppDataSource.getRepository(UsuarioEntity).delete([dueño.id_usuario, otro.id_usuario, ajeno.id_usuario]);
      await AppDataSource.destroy();
    }
  });

  it("debe mostrar la disponibilidad de 12 meses sin pedir sesión", async () => {
    const response = await request(app).get("/api/arriendos/disponibilidad");

    // Expectativa 1
    expect(response.statusCode).toBe(200);
    // Expectativa 2
    expect(response.body.meses).toHaveLength(12);
    // Expectativa 3
    expect(response.body.meses[0]).toBe(mesActual);
  });

  it("debe responder 401 al arrendar sin sesión", async () => {
    const response = await request(app)
      .post("/api/arriendos")
      .send({ id_taller: taller.id_taller, mes_inicio: mesInicio, meses: 1 });

    // Expectativa 4
    expect(response.statusCode).toBe(401);
  });

  it("debe responder 403 si un cliente intenta crear un arriendo directo", async () => {
    const response = await arrendar(tokenAjeno, { id_taller: taller.id_taller, mes_inicio: mesInicio, meses: 1 });

    // Expectativa 5
    expect(response.statusCode).toBe(403);
  });

  it("debe confirmar un arriendo de 3 meses y calcular el total", async () => {
    const response = await arrendar(tokenDueño, { id_taller: taller.id_taller, mes_inicio: mesInicio, meses: 3 });
    idArriendo = response.body.arriendo?.id_arriendo;

    // Expectativa 6
    expect(response.statusCode).toBe(201);
    // Expectativa 7
    expect(response.body.arriendo.total).toBe(precio * 3);
    // Expectativa 8
    expect(response.body.arriendo.fecha_inicio).toBe(`${mesInicio}-01`);
  });

  it("debe marcar esos 3 meses como ocupados, y solo en ese taller", async () => {
    const response = await request(app).get("/api/arriendos/disponibilidad");
    const ocupados = response.body.ocupados[String(taller.id_taller)];

    // Expectativa 9
    expect(ocupados).toEqual(mesesArrendados);
    // Expectativa 10
    expect(response.body.ocupados[String(taller0.id_taller)]).toBeUndefined();
  });

  it("debe responder 409 si otra persona pide un mes que se cruza con el arriendo", async () => {
    const response = await arrendar(tokenOtro, {
      id_taller: taller.id_taller,
      mes_inicio: mesesArrendados[2],
      meses: 2,
    });

    // Expectativa 11
    expect(response.statusCode).toBe(409);
  });

  it("debe permitir arrendar el mes siguiente al último arrendado", async () => {
    const siguiente = sumarMeses(mesesArrendados[2], 1);
    const response = await arrendar(tokenOtro, { id_taller: taller.id_taller, mes_inicio: siguiente, meses: 1 });

    // Expectativa 12
    expect(response.statusCode).toBe(201);
  });

  it("debe rechazar un mes pasado, uno demasiado lejano y más de 12 meses", async () => {
    const pasado = await arrendar(tokenOtro, {
      id_taller: taller.id_taller,
      mes_inicio: sumarMeses(mesActual, -1),
      meses: 1,
    });
    const lejano = await arrendar(tokenOtro, {
      id_taller: taller.id_taller,
      mes_inicio: sumarMeses(mesActual, 12),
      meses: 1,
    });
    const demasiados = await arrendar(tokenOtro, { id_taller: taller.id_taller, mes_inicio: mesInicio, meses: 13 });

    // Expectativa 13
    expect(pasado.statusCode).toBe(400);
    // Expectativa 14
    expect(lejano.statusCode).toBe(400);
    // Expectativa 15
    expect(demasiados.statusCode).toBe(400);
  });

  it("no debe permitir arrendar el Taller 0, que se reserva por hora", async () => {
    const response = await arrendar(tokenOtro, { id_taller: taller0.id_taller, mes_inicio: mesInicio, meses: 1 });

    // Expectativa 16
    expect(response.statusCode).toBe(400);
  });

  it("debe responder 403 si alguien cancela un arriendo que no es suyo", async () => {
    const response = await request(app)
      .delete(`/api/arriendos/${idArriendo}`)
      .set("Authorization", `Bearer ${tokenAjeno}`);

    // Expectativa 17
    expect(response.statusCode).toBe(403);
  });

  it("debe liberar los meses cuando quien arrendó cancela antes de que empiece", async () => {
    const cancelar = await request(app)
      .delete(`/api/arriendos/${idArriendo}`)
      .set("Authorization", `Bearer ${tokenDueño}`);
    const disponibilidad = await request(app).get("/api/arriendos/disponibilidad");
    const ocupados = disponibilidad.body.ocupados[String(taller.id_taller)] || [];

    // Expectativa 18
    expect(cancelar.statusCode).toBe(200);
    // Expectativa 19
    expect(ocupados.filter((m) => mesesArrendados.slice(0, 3).includes(m))).toEqual([]);
  });

  it("debe responder 409 si se cancela dos veces el mismo arriendo", async () => {
    const response = await request(app)
      .delete(`/api/arriendos/${idArriendo}`)
      .set("Authorization", `Bearer ${tokenDueño}`);

    // Expectativa 20
    expect(response.statusCode).toBe(409);
  });
});