"use strict";

import { EntitySchema } from "typeorm";

const PagoEntity = new EntitySchema({
    name: "Pago",
    tableName: "pagos",
    columns: {
        id_pago: {
            primary: true,
            type: "int",
            generated: true,
        },
        tipo: {
            type: "varchar",
            length: 30,
            default: "taller_mensual",
        },
        concepto: {
            type: "varchar",
            length: 120,
            nullable: false,
        },
        periodo: {
            type: "date",
            nullable: false,
        },
        vence: {
            type: "date",
            nullable: false,
        },
        monto: {
            type: "int",
            nullable: false,
        },
        estado: {
            type: "varchar",
            length: 20,
            default: "pendiente",
        },
        metodo: {
            type: "varchar",
            length: 20,
            nullable: true,
        },
        comprobante: {
            type: "varchar",
            length: 255,
            nullable: true,
        },
        webpay_token: {
            type: "varchar",
            length: 100,
            nullable: true,
        },
        webpay_orden: {
            type: "varchar",
            length: 30,
            nullable: true,
        },
        limite: {
            type: "varchar",
            length: 16,
            nullable: true,
        },
        fecha_pago: {
            type: "timestamp",
            nullable: true,
        },
        motivo_rechazo: {
            type: "varchar",
            length: 200,
            nullable: true,
        },
        id_revisor: {
            type: "int",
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
        asignacion: {
            type: "many-to-one",
            target: "AsignacionTaller",
            joinColumn: { name: "id_asignacion" },
            nullable: true,
            onDelete: "SET NULL",
        },
        taller: {
            type: "many-to-one",
            target: "Taller",
            joinColumn: { name: "id_taller" },
            nullable: true,
            onDelete: "SET NULL",
        },
        reserva: {
            type: "many-to-one",
            target: "Reserva",
            joinColumn: { name: "id_reserva" },
            nullable: true,
            onDelete: "SET NULL",
        },
        usuario: {
            type: "many-to-one",
            target: "Usuario",
            joinColumn: { name: "id_usuario" },
            nullable: false,
            onDelete: "CASCADE",
        },
    },
    uniques: [{ name: "UQ_pago_asignacion_periodo", columns: ["asignacion", "periodo"] }],
    indices: [
        { name: "IDX_pago_usuario_estado", columns: ["usuario", "estado"] },
        { name: "IDX_pago_webpay_token", columns: ["webpay_token"] },
    ],
});

export default PagoEntity;