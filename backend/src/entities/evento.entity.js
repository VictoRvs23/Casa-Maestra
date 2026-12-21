"use strict";

import { EntitySchema } from "typeorm";

const EventoEntity = new EntitySchema({
    name: "Evento",
    tableName: "eventos",
    columns: {
        id_evento: {
            primary: true,
            type: "int",
            generated: true,
        },
        titulo: {
            type: "varchar",
            length: 120,
            nullable: false,
        },
        descripcion: {
            type: "text",
            nullable: false,
        },
        fecha_inicio: {
            type: "date",
            nullable: false,
        },
        fecha_fin: {
            type: "date",
            nullable: false,
        },
        hora_inicio: {
            type: "varchar",
            length: 5,
            nullable: false,
        },
        hora_fin: {
            type: "varchar",
            length: 5,
            nullable: false,
        },
        lugar: {
            type: "varchar",
            length: 120,
            nullable: false,
        },
        estado: {
            type: "varchar",
            length: 12,
            nullable: false,
            default: "proximamente",
        },
        motivo_aplazo: {
            type: "varchar",
            length: 300,
            nullable: true,
        },
        fecha_anterior: {
            type: "date",
            nullable: true,
        },
        participan_residentes: {
            type: "boolean",
            default: true,
        },
        acepta_expositores: {
            type: "boolean",
            default: true,
        },
        imagen: {
            type: "varchar",
            length: 255,
            nullable: true,
        },
        created_at: {
            type: "timestamp",
            createDate: true,
        },
        updated_at: {
            type: "timestamp",
            updateDate: true,
        },
    },
    indices: [
        {
            name: "IDX_evento_estado_fecha",
            columns: ["estado", "fecha_inicio"],
        },
    ],
});

export default EventoEntity;