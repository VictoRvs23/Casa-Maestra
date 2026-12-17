"use strict";

import { EntitySchema } from "typeorm";

const ReservaEntity = new EntitySchema({
    name: "Reserva",
    tableName: "reservas",
    columns: {
        id_reserva: {
            primary: true,
            type: "int",
            generated: true,
        },
        fecha: {
            type: "date",
            nullable: false,
        },
        hora_inicio: {
            type: "time",
            nullable: false,
        },
        hora_fin: {
            type: "time",
            nullable: false,
        },
        estado: {
            type: "varchar",
            length: 20,
            default: "confirmada",
        },
        politicas_version: {
            type: "varchar",
            length: 20,
            nullable: true,
        },
        politicas_aceptadas_en: {
            type: "timestamp",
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
});

export default ReservaEntity;