"use strict";
import { EntitySchema } from "typeorm";

const RegistroActividadEntity = new EntitySchema({
    name: "RegistroActividad",
    tableName: "registro_actividad",
    columns: {
        id_registro: {
            primary: true,
            type: "int",
            generated: true,
        },
        id_usuario: {
            type: "int",
            nullable: true,
        },
        nombre_actor: {
            type: "varchar",
            length: 120,
            nullable: true,
        },
        rol_actor: {
            type: "varchar",
            length: 20,
            nullable: true,
        },
        tipo: {
            type: "varchar",
            length: 20,
            nullable: false,
        },
        descripcion: {
            type: "varchar",
            length: 300,
            nullable: false,
        },
        ip: {
            type: "varchar",
            length: 60,
            nullable: true,
        },
        created_at: {
            type: "timestamp",
            createDate: true,
        },
    },
    indices: [
        { name: "IDX_registro_actividad_fecha", columns: ["created_at"] },
        { name: "IDX_registro_actividad_tipo", columns: ["tipo"] },
    ],
});

export default RegistroActividadEntity;
