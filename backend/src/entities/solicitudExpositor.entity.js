"use strict";

import { EntitySchema } from "typeorm";

const SolicitudExpositorEntity = new EntitySchema({
    name: "SolicitudExpositor",
    tableName: "solicitudes_expositor",
    columns: {
        id_solicitud: {
            primary: true,
            type: "int",
            generated: true,
        },
        nombre: {
            type: "varchar",
            length: 60,
            nullable: false,
        },
        apellido: {
            type: "varchar",
            length: 60,
            nullable: false,
        },
        email: {
            type: "varchar",
            length: 120,
            nullable: false,
        },
        telefono: {
            type: "varchar",
            length: 20,
            nullable: false,
        },
        emprendimiento: {
            type: "varchar",
            length: 80,
            nullable: false,
        },
        rubro: {
            type: "varchar",
            length: 80,
            nullable: false,
        },
        redes: {
            type: "varchar",
            length: 150,
            nullable: true,
        },
        descripcion: {
            type: "text",
            nullable: false,
        },
        estado: {
            type: "varchar",
            length: 20,
            default: "pendiente",
        },
        motivo_rechazo: {
            type: "varchar",
            length: 300,
            nullable: true,
        },
        revisada_en: {
            type: "timestamp",
            nullable: true,
        },
        created_at: {
            type: "timestamp",
            createDate: true,
        },
    },
    relations: {
        evento: {
            type: "many-to-one",
            target: "Evento",
            joinColumn: { name: "id_evento" },
            nullable: false,
            onDelete: "CASCADE",
        },
        usuario: {
            type: "many-to-one",
            target: "Usuario",
            joinColumn: { name: "id_usuario" },
            nullable: false,
            onDelete: "CASCADE",
        },
    },
    indices: [
        {
            name: "IDX_solicitud_expositor_estado",
            columns: ["estado"],
        },
    ],
});

export default SolicitudExpositorEntity;