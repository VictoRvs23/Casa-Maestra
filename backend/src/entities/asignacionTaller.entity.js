"use strict";

import { EntitySchema } from "typeorm";

const AsignacionTallerEntity = new EntitySchema({
    name: "AsignacionTaller",
    tableName: "asignaciones_taller",
    columns: {
        id_asignacion: {
            primary: true,
            type: "int",
            generated: true,
        },
        monto_mensual: {
            type: "int",
            nullable: false,
        },
        dia_vencimiento: {
            type: "int",
            nullable: false,
        },
        fecha_inicio: {
            type: "date",
            nullable: false,
        },
        fecha_fin: {
            type: "date",
            nullable: true,
        },
        activa: {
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
        usuario: {
            type: "many-to-one",
            target: "Usuario",
            joinColumn: { name: "id_usuario" },
            nullable: false,
            onDelete: "CASCADE",
        },
    },
});

export default AsignacionTallerEntity;