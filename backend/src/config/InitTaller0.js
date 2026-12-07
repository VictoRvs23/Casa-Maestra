"use strict";
import { AppDataSource } from "./configDb.js";
import TallerEntity from "../entities/taller.entity.js";
import AgendaEntity from "../entities/agenda.entity.js";

export async function createTaller0() {
    const tallerRepository = AppDataSource.getRepository(TallerEntity);
    const agendaRepository = AppDataSource.getRepository(AgendaEntity);

    const existente = await tallerRepository.findOneBy({ tipo_arriendo: "por_hora" });
    if (existente) {
        console.log("=> Taller 0 ya existente en la base de datos.");
        return existente;
    }

    const taller = await tallerRepository.save(
        tallerRepository.create({
            nombre: "Taller 0",
            descripcion: "Sala equipada para tu oficio, disponible por hora.",
            tipo_arriendo: "por_hora",
            capacidad: 5,
            ancho_metros: 4,
            largo_metros: 6,
            precio: 10000,
            disponible: true,
        })
    );

    const bloques = [1, 2, 3, 4, 5, 6].map((dia_semana) =>
        agendaRepository.create({
            dia_semana,
            hora_inicio: "10:00",
            hora_fin: "19:00",
            activo: true,
            taller: { id_taller: taller.id_taller },
        })
    );
    await agendaRepository.save(bloques);

    console.log("=> Taller 0 creado con su horario inicial.");
    return taller;
}