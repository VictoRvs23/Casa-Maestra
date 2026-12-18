"use strict";

import { EntitySchema } from "typeorm";

const EventoImagenEntity = new EntitySchema({
    name: "EventoImagen",
    tableName: "evento_imagenes",
    columns: {
        id_imagen: {
            primary: true,
            type: "int",
            generated: true,
        },
        ruta: {
            type: "varchar",
            length: 255,
            nullable: false,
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
    },
});

export default EventoImagenEntity;