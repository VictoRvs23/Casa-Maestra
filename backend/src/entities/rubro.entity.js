"use strict";

import { EntitySchema } from "typeorm";

const RubroEntity = new EntitySchema({
    name: "Rubro",
    tableName: "rubros",
    columns: {
        id_rubro: {
            primary: true,
            type: "int",
            generated: true,
        },
        nombre: {
            type: "varchar",
            length: 80,
            nullable: false,
        },
        descripcion: {
            type: "text",
            nullable: true,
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
    relations: {
        artistas: {
            type: "many-to-many",
            target: "Usuario",
            joinTable: {
                name: "rubro_artistas",
                joinColumn: { name: "id_rubro", referencedColumnName: "id_rubro" },
                inverseJoinColumn: { name: "id_usuario", referencedColumnName: "id_usuario" },
            },
        },
    },
});

export default RubroEntity;