"use strict";

import { EntitySchema } from "typeorm";

const TallerImagenEntity = new EntitySchema({
    name: "TallerImagen",
    tableName: "taller_imagenes",
    columns: {
        id_imagen: {
            primary: true,
            type: "int",
            generated: true,
        },
        id_taller: {
            type: "int",
            nullable: false,
        },
        ruta: {
            type: "varchar",
            length: 255,
            nullable: false,
        },
        orden: {
            type: "int",
            default: 0,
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
            onDelete: "CASCADE",
        },
    },
    indices: [
        {
            name: "IDX_taller_imagen_taller",
            columns: ["id_taller"],
        },
    ],
});

export default TallerImagenEntity;