"use strict";

import { EntitySchema } from "typeorm";

const SolicitudArriendoEntity = new EntitySchema({
    name: "SolicitudArriendo",
    tableName: "solicitudes_arriendo",
    columns: {
        id_solicitud: {
            primary: true,
            type: "int",
            generated: true,
        },
        mes_inicio: {
            type: "date",
            nullable: false,
        },
        meses: {
            type: "int",
            nullable: false,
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
        rut: {
            type: "varchar",
            length: 12,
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
        id_arriendo: {
            type: "int",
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
        taller: {
            type: "many-to-one",
            target: "Taller",
            joinColumn: { name: "id_taller" },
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
            name: "IDX_solicitud_arriendo_estado",
            columns: ["estado"],
        },
    ],
});

export default SolicitudArriendoEntity;