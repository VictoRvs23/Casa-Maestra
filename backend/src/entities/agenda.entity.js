"use strict";

import { EntitySchema } from "typeorm";

const AgendaEntity = new EntitySchema({
    name: "Agenda",
    tableName: "agendas",
    columns: {
        id_agenda: {
            primary: true,
            type: "int",
            generated: true,
        },
        dia_semana: {
            type: "int",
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
        activo: {
            type: "boolean",
            default: true,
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
    },
});

export default AgendaEntity;