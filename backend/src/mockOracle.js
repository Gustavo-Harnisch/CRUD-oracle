// In-memory Oracle mock store and PL/SQL / SQL executor for AI Studio runtime
// Replaces live Oracle XE connection when OracleDB is unavailable.

const crypto = require('crypto');
const bcrypt = require('bcryptjs');
const config = require('./config');

function makeError(message, errorNum) {
  const err = new Error(message);
  if (errorNum !== undefined) err.errorNum = errorNum;
  return err;
}

function makeCursor(rows) {
  let index = 0;
  const data = Array.isArray(rows) ? rows : [];
  return {
    async getRows(numRows) {
      if (numRows === undefined || numRows === null) {
        const slice = data.slice(index);
        index = data.length;
        return slice;
      }
      const slice = data.slice(index, index + numRows);
      index += numRows;
      return slice;
    },
    async close() {}
  };
}

function createInitialState() {
  // Password hashes matching db/seed_full_demo.sql & db/demo_credentials.txt
  const HASH_ADMIN = '$2a$10$4PKlqEd.yqxq/sqPK3eyp.8oYpKpstmL3dK1R9X4pNkukuDMMAdu.'; // Gustavo_make_ALL2004.
  const HASH_EMPLEADO = '$2a$10$2Pz5XLwrm1waZtBePFgkcuI5AdkfDFaX8tLI33GRbbo8cCdtHv1BG'; // gustavo_empleado
  const HASH_CLIENTE = '$2a$10$wZZfA4QNAE5CDfNlEByJ0eX8geyStz3R6NQzd.7UCrU08JMKjsyxu'; // gustavo_cliente
  const HASH_DEMO = '$2a$10$R4gAes1yY3W08LJi84SX2eHI1y19clorv1PelbHyML4lQxCalWZU6'; // Demo1234

  const now = new Date();
  const addDays = (days) => {
    const d = new Date(now);
    d.setDate(d.getDate() + days);
    d.setHours(0, 0, 0, 0);
    return d;
  };

  return {
    seq: {
      rol: 10,
      solicitud: 10,
      tipoHab: 10,
      hab: 20,
      tipoServ: 10,
      serv: 20,
      horario: 50,
      prod: 20,
      prov: 10,
      pedido: 10,
      dep: 10,
      emp: 20,
      res: 10,
      resServ: 10,
      evento: 10,
      contacto: 10,
      resp: 10,
      token: 1
    },
    roles: [
      { COD_ROL: 1, NOMBRE_ROL: 'ADMIN' },
      { COD_ROL: 2, NOMBRE_ROL: 'EMPLOYEE' },
      { COD_ROL: 3, NOMBRE_ROL: 'USER' }
    ],
    users: [
      { COD_USUARIO: 11111111, NOMBRE_USUARIO: 'Gustavo', APELLIDO1_USUARIO: 'Admin', APELLIDO2_USUARIO: 'Demo', EMAIL_USUARIO: 'gustavo.admin@example.com', TELEFONO_USUARIO: '999999999', CONTRASENA_HASH: HASH_ADMIN, COD_ESTADO_USUARIO: 1 },
      { COD_USUARIO: 22222222, NOMBRE_USUARIO: 'Gustavo', APELLIDO1_USUARIO: 'Empleado', APELLIDO2_USUARIO: 'Demo', EMAIL_USUARIO: 'gustavo.empleado@example.com', TELEFONO_USUARIO: '999999999', CONTRASENA_HASH: HASH_EMPLEADO, COD_ESTADO_USUARIO: 1 },
      { COD_USUARIO: 33333333, NOMBRE_USUARIO: 'Gustavo', APELLIDO1_USUARIO: 'Cliente', APELLIDO2_USUARIO: 'Demo', EMAIL_USUARIO: 'gustavo.cliente@example.com', TELEFONO_USUARIO: '999999999', CONTRASENA_HASH: HASH_CLIENTE, COD_ESTADO_USUARIO: 1 },
      { COD_USUARIO: 40000001, NOMBRE_USUARIO: 'Alex', APELLIDO1_USUARIO: 'Rivera', APELLIDO2_USUARIO: 'Demo', EMAIL_USUARIO: 'alex.rivera.demo@example.com', TELEFONO_USUARIO: '999999999', CONTRASENA_HASH: HASH_DEMO, COD_ESTADO_USUARIO: 1 },
      { COD_USUARIO: 40000002, NOMBRE_USUARIO: 'Bruno', APELLIDO1_USUARIO: 'Lopez', APELLIDO2_USUARIO: 'Demo', EMAIL_USUARIO: 'bruno.lopez.demo@example.com', TELEFONO_USUARIO: '999999999', CONTRASENA_HASH: HASH_DEMO, COD_ESTADO_USUARIO: 1 },
      { COD_USUARIO: 40000003, NOMBRE_USUARIO: 'Carla', APELLIDO1_USUARIO: 'Diaz', APELLIDO2_USUARIO: 'Demo', EMAIL_USUARIO: 'carla.diaz.demo@example.com', TELEFONO_USUARIO: '999999999', CONTRASENA_HASH: HASH_DEMO, COD_ESTADO_USUARIO: 1 },
      { COD_USUARIO: 40000004, NOMBRE_USUARIO: 'Diego', APELLIDO1_USUARIO: 'Torres', APELLIDO2_USUARIO: 'Demo', EMAIL_USUARIO: 'diego.torres.demo@example.com', TELEFONO_USUARIO: '999999999', CONTRASENA_HASH: HASH_DEMO, COD_ESTADO_USUARIO: 1 },
      { COD_USUARIO: 40000005, NOMBRE_USUARIO: 'Elena', APELLIDO1_USUARIO: 'Paz', APELLIDO2_USUARIO: 'Demo', EMAIL_USUARIO: 'elena.paz.demo@example.com', TELEFONO_USUARIO: '999999999', CONTRASENA_HASH: HASH_DEMO, COD_ESTADO_USUARIO: 1 },
      { COD_USUARIO: 40000006, NOMBRE_USUARIO: 'Felipe', APELLIDO1_USUARIO: 'Lara', APELLIDO2_USUARIO: 'Demo', EMAIL_USUARIO: 'felipe.lara.demo@example.com', TELEFONO_USUARIO: '999999999', CONTRASENA_HASH: HASH_DEMO, COD_ESTADO_USUARIO: 1 }
    ],
    userRoles: [
      { COD_USUARIO: 11111111, COD_ROL: 1 },
      { COD_USUARIO: 22222222, COD_ROL: 2 },
      { COD_USUARIO: 33333333, COD_ROL: 3 },
      { COD_USUARIO: 40000001, COD_ROL: 2 },
      { COD_USUARIO: 40000002, COD_ROL: 2 },
      { COD_USUARIO: 40000003, COD_ROL: 2 },
      { COD_USUARIO: 40000004, COD_ROL: 2 },
      { COD_USUARIO: 40000005, COD_ROL: 2 },
      { COD_USUARIO: 40000006, COD_ROL: 2 }
    ],
    tokens: [],
    revokedTokens: new Set(),
    revokedUserBefore: new Map(),
    adminRequests: [],
    regions: [
      { COD_REGION: 10, REGION: 'MAULE' },
      { COD_REGION: 11, REGION: 'OHIGGINS' },
      { COD_REGION: 12, REGION: 'NUBLE' },
      { COD_REGION: 13, REGION: 'BIOBIO' }
    ],
    cities: [
      { COD_CIUDAD: 100, CIUDAD: 'TALCA', COD_REGION: 10 },
      { COD_CIUDAD: 101, CIUDAD: 'CURICO', COD_REGION: 10 },
      { COD_CIUDAD: 102, CIUDAD: 'LINARES', COD_REGION: 10 },
      { COD_CIUDAD: 103, CIUDAD: 'CAUQUENES', COD_REGION: 10 },
      { COD_CIUDAD: 110, CIUDAD: 'RANCAGUA', COD_REGION: 11 },
      { COD_CIUDAD: 111, CIUDAD: 'SAN FERNANDO', COD_REGION: 11 },
      { COD_CIUDAD: 120, CIUDAD: 'CHILLAN', COD_REGION: 12 },
      { COD_CIUDAD: 121, CIUDAD: 'SAN CARLOS', COD_REGION: 12 },
      { COD_CIUDAD: 130, CIUDAD: 'CONCEPCION', COD_REGION: 13 },
      { COD_CIUDAD: 131, CIUDAD: 'LOS ANGELES', COD_REGION: 13 }
    ],
    departments: [
      { COD_DEPARTAMENTO: 1, NOMBRE: 'Recepcion', JEFE_EMPLEADO_ID: 2, PRESUPUESTO: 15000000 },
      { COD_DEPARTAMENTO: 2, NOMBRE: 'Mantenimiento', JEFE_EMPLEADO_ID: 3, PRESUPUESTO: 18000000 },
      { COD_DEPARTAMENTO: 3, NOMBRE: 'Limpieza', JEFE_EMPLEADO_ID: 4, PRESUPUESTO: 12000000 },
      { COD_DEPARTAMENTO: 4, NOMBRE: 'Servicios', JEFE_EMPLEADO_ID: 7, PRESUPUESTO: 14000000 },
      { COD_DEPARTAMENTO: 5, NOMBRE: 'Seguridad', JEFE_EMPLEADO_ID: null, PRESUPUESTO: 13000000 },
      { COD_DEPARTAMENTO: 6, NOMBRE: 'Cocina', JEFE_EMPLEADO_ID: null, PRESUPUESTO: 16000000 }
    ],
    estadosLaborales: [
      { COD_ESTADO_LABORAL: 1, ESTADO_LABORAL: 'ACTIVO' },
      { COD_ESTADO_LABORAL: 2, ESTADO_LABORAL: 'INACTIVO' },
      { COD_ESTADO_LABORAL: 3, ESTADO_LABORAL: 'LICENCIA' }
    ],
    employees: [
      { COD_EMPLEADO: 1, COD_USUARIO: 22222222, COD_DEPARTAMENTO: 1, CARGO: 'Coordinador General', SUELDO_BASE: 850000, FECHA_CONTRATACION: addDays(-120), COD_ESTADO_LABORAL: 1 },
      { COD_EMPLEADO: 2, COD_USUARIO: 40000001, COD_DEPARTAMENTO: 1, CARGO: 'Recepcionista', SUELDO_BASE: 750000, FECHA_CONTRATACION: addDays(-90), COD_ESTADO_LABORAL: 1 },
      { COD_EMPLEADO: 3, COD_USUARIO: 40000002, COD_DEPARTAMENTO: 2, CARGO: 'Tecnico', SUELDO_BASE: 820000, FECHA_CONTRATACION: addDays(-80), COD_ESTADO_LABORAL: 1 },
      { COD_EMPLEADO: 4, COD_USUARIO: 40000003, COD_DEPARTAMENTO: 3, CARGO: 'Operador', SUELDO_BASE: 700000, FECHA_CONTRATACION: addDays(-60), COD_ESTADO_LABORAL: 1 },
      { COD_EMPLEADO: 5, COD_USUARIO: 40000004, COD_DEPARTAMENTO: 2, CARGO: 'Tecnico', SUELDO_BASE: 820000, FECHA_CONTRATACION: addDays(-50), COD_ESTADO_LABORAL: 1 },
      { COD_EMPLEADO: 6, COD_USUARIO: 40000005, COD_DEPARTAMENTO: 1, CARGO: 'Recepcionista', SUELDO_BASE: 750000, FECHA_CONTRATACION: addDays(-40), COD_ESTADO_LABORAL: 1 },
      { COD_EMPLEADO: 7, COD_USUARIO: 40000006, COD_DEPARTAMENTO: 4, CARGO: 'Mozo', SUELDO_BASE: 680000, FECHA_CONTRATACION: addDays(-30), COD_ESTADO_LABORAL: 1 }
    ],
    employeeSkills: [
      { COD_EMPLEADO: 1, CATEGORIA: 'SPA', TIPO: 'SERVICIO' },
      { COD_EMPLEADO: 1, CATEGORIA: 'LIMPIEZA', TIPO: 'SERVICIO' },
      { COD_EMPLEADO: 1, CATEGORIA: 'TOUR', TIPO: 'SERVICIO' },
      { COD_EMPLEADO: 1, CATEGORIA: 'PAQUETE', TIPO: 'SERVICIO' },
      { COD_EMPLEADO: 4, CATEGORIA: 'LIMPIEZA', TIPO: 'SERVICIO' },
      { COD_EMPLEADO: 7, CATEGORIA: 'SPA', TIPO: 'SERVICIO' }
    ],
    roomTypes: [
      { COD_TIPO_HABITACION: 1, TIPO_HABITACION: 'INDIVIDUAL' },
      { COD_TIPO_HABITACION: 2, TIPO_HABITACION: 'DOBLE' },
      { COD_TIPO_HABITACION: 3, TIPO_HABITACION: 'SUITE' },
      { COD_TIPO_HABITACION: 4, TIPO_HABITACION: 'FAMILIAR' }
    ],
    roomStatuses: [
      { COD_ESTADO_HABITACION: 1, ESTADO_HABITACION: 'LIBRE' },
      { COD_ESTADO_HABITACION: 2, ESTADO_HABITACION: 'OCUPADA' },
      { COD_ESTADO_HABITACION: 3, ESTADO_HABITACION: 'MANTENCION' }
    ],
    rooms: [
      { COD_HABITACION: 1, NRO_HABITACION: 101, CAPACIDAD: 1, PRECIO_BASE: 42000, COD_TIPO_HABITACION: 1, COD_ESTADO_HABITACION: 1, COD_USUARIO_OCUPANTE: null },
      { COD_HABITACION: 2, NRO_HABITACION: 102, CAPACIDAD: 2, PRECIO_BASE: 58000, COD_TIPO_HABITACION: 2, COD_ESTADO_HABITACION: 1, COD_USUARIO_OCUPANTE: null },
      { COD_HABITACION: 3, NRO_HABITACION: 201, CAPACIDAD: 2, PRECIO_BASE: 65000, COD_TIPO_HABITACION: 2, COD_ESTADO_HABITACION: 2, COD_USUARIO_OCUPANTE: 33333333 },
      { COD_HABITACION: 4, NRO_HABITACION: 202, CAPACIDAD: 3, PRECIO_BASE: 88000, COD_TIPO_HABITACION: 3, COD_ESTADO_HABITACION: 1, COD_USUARIO_OCUPANTE: null },
      { COD_HABITACION: 5, NRO_HABITACION: 301, CAPACIDAD: 4, PRECIO_BASE: 112000, COD_TIPO_HABITACION: 4, COD_ESTADO_HABITACION: 1, COD_USUARIO_OCUPANTE: null },
      { COD_HABITACION: 6, NRO_HABITACION: 302, CAPACIDAD: 2, PRECIO_BASE: 95000, COD_TIPO_HABITACION: 3, COD_ESTADO_HABITACION: 3, COD_USUARIO_OCUPANTE: null }
    ],
    serviceTypes: [
      { COD_TIPO_SERVICIO: 1, NOMBRE: 'SPA' },
      { COD_TIPO_SERVICIO: 2, NOMBRE: 'LIMPIEZA' },
      { COD_TIPO_SERVICIO: 3, NOMBRE: 'TOUR' },
      { COD_TIPO_SERVICIO: 4, NOMBRE: 'GASTRONOMIA' },
      { COD_TIPO_SERVICIO: 5, NOMBRE: 'PAQUETE' }
    ],
    services: [
      { COD_SERVICIO: 1, NOMBRE: 'Spa Relax', DESCRIPCION: 'Acceso spa, sauna y circuito termal', PRECIO: 25000, COD_TIPO_SERVICIO: 1, ESTADO: 'activo', ES_DESTACADO: 'Y', ORDEN: 1, CREATED_AT: addDays(-30), UPDATED_AT: addDays(-5) },
      { COD_SERVICIO: 2, NOMBRE: 'Room Clean', DESCRIPCION: 'Limpieza completa y recambio de lenceria', PRECIO: 12000, COD_TIPO_SERVICIO: 2, ESTADO: 'activo', ES_DESTACADO: 'N', ORDEN: 2, CREATED_AT: addDays(-30), UPDATED_AT: addDays(-5) },
      { COD_SERVICIO: 3, NOMBRE: 'Exterior Tour', DESCRIPCION: 'Tour guiado por vinedos y reserva del Maule', PRECIO: 30000, COD_TIPO_SERVICIO: 3, ESTADO: 'activo', ES_DESTACADO: 'Y', ORDEN: 3, CREATED_AT: addDays(-30), UPDATED_AT: addDays(-5) },
      { COD_SERVICIO: 4, NOMBRE: 'Desayuno Gourmet', DESCRIPCION: 'Desayuno artesanal servido en habitacion o salon', PRECIO: 14000, COD_TIPO_SERVICIO: 4, ESTADO: 'activo', ES_DESTACADO: 'Y', ORDEN: 4, CREATED_AT: addDays(-25), UPDATED_AT: addDays(-5) },
      { COD_SERVICIO: 5, NOMBRE: 'Paquete Bienestar Maule', DESCRIPCION: 'Incluye Spa Relax + amenities premium y te herbal', PRECIO: 42000, COD_TIPO_SERVICIO: 5, ESTADO: 'activo', ES_DESTACADO: 'Y', ORDEN: 5, CREATED_AT: addDays(-20), UPDATED_AT: addDays(-2) }
    ],
    serviceSchedules: [
      { COD_HORARIO: 1, COD_SERVICIO: 1, HORA_INICIO: 10, HORA_FIN: 20 },
      { COD_HORARIO: 2, COD_SERVICIO: 2, HORA_INICIO: 9, HORA_FIN: 17 },
      { COD_HORARIO: 3, COD_SERVICIO: 3, HORA_INICIO: 9, HORA_FIN: 13 },
      { COD_HORARIO: 4, COD_SERVICIO: 4, HORA_INICIO: 7, HORA_FIN: 11 },
      { COD_HORARIO: 5, COD_SERVICIO: 5, HORA_INICIO: 10, HORA_FIN: 19 }
    ],
    paquetes: [5],
    paqueteServicios: [
      { COD_PAQUETE: 5, COD_SERVICIO_INCL: 1 }
    ],
    products: [
      { COD_PRODUCTO: 1, NOMBRE_PRODUCTO: 'Toalla Blanca', COD_TIPO_SERVICIO: 1, PRECIO_PRODUCTO: 5000, CANTIDAD_PRODUCTO: 50, STOCK_PRODUCTO: 50, UMBRAL_ALERTA: 15 },
      { COD_PRODUCTO: 2, NOMBRE_PRODUCTO: 'Set Amenity', COD_TIPO_SERVICIO: 2, PRECIO_PRODUCTO: 4000, CANTIDAD_PRODUCTO: 80, STOCK_PRODUCTO: 80, UMBRAL_ALERTA: 20 },
      { COD_PRODUCTO: 3, NOMBRE_PRODUCTO: 'Linterna', COD_TIPO_SERVICIO: 3, PRECIO_PRODUCTO: 6000, CANTIDAD_PRODUCTO: 30, STOCK_PRODUCTO: 12, UMBRAL_ALERTA: 15 },
      { COD_PRODUCTO: 4, NOMBRE_PRODUCTO: 'Aceite Esencial Lavanda', COD_TIPO_SERVICIO: 1, PRECIO_PRODUCTO: 8500, CANTIDAD_PRODUCTO: 25, STOCK_PRODUCTO: 25, UMBRAL_ALERTA: 10 },
      { COD_PRODUCTO: 5, NOMBRE_PRODUCTO: 'Cafe de Grano Maule', COD_TIPO_SERVICIO: 4, PRECIO_PRODUCTO: 7500, CANTIDAD_PRODUCTO: 40, STOCK_PRODUCTO: 40, UMBRAL_ALERTA: 10 }
    ],
    serviceProducts: [
      { COD_SERVICIO: 5, COD_PRODUCTO: 1, CANTIDAD_BASE: 2, PRECIO_EXTRA: 0 },
      { COD_SERVICIO: 5, COD_PRODUCTO: 4, CANTIDAD_BASE: 1, PRECIO_EXTRA: 2000 }
    ],
    providers: [
      { COD_PROVEEDOR: 1, NOMBRE_PROVEEDOR: 'Distribuidora Maule Spa', DIRECCION_PROVEEDOR: 'Av. San Miguel 1420', TELEFONO_PROVEEDOR: 712223344, CORREO: 'ventas@maulespa.cl', COD_REGION: 10, COD_CIUDAD: 100 },
      { COD_PROVEEDOR: 2, NOMBRE_PROVEEDOR: 'Insumos Hoteleros del Sur', DIRECCION_PROVEEDOR: 'Ruta 5 Sur Km 190', TELEFONO_PROVEEDOR: 752334455, CORREO: 'contacto@insumossur.cl', COD_REGION: 10, COD_CIUDAD: 101 },
      { COD_PROVEEDOR: 3, NOMBRE_PROVEEDOR: 'Tostaduria Cordillera', DIRECCION_PROVEEDOR: 'Calle Independencia 455', TELEFONO_PROVEEDOR: 722445566, CORREO: 'pedidos@tostaduria.cl', COD_REGION: 11, COD_CIUDAD: 110 }
    ],
    purchases: [
      {
        COD_PEDIDO: 1,
        VALOR_TOTAL: 220000,
        FECHA_PEDIDO: addDays(-7),
        COD_EMPLEADO: 1,
        DETALLE: [
          { COD_PROVEEDOR: 1, COD_PRODUCTO: 1, NOMBRE_PRODUCTO: 'Toalla Blanca', CANTIDAD_PRODUCTO: 20, PRECIO_COMPRA: 4500, PRECIO_TOTAL: 90000 },
          { COD_PROVEEDOR: 2, COD_PRODUCTO: 2, NOMBRE_PRODUCTO: 'Set Amenity', CANTIDAD_PRODUCTO: 40, PRECIO_COMPRA: 3250, PRECIO_TOTAL: 130000 }
        ]
      }
    ],
    reservationStatuses: [
      { COD_ESTADO_RESERVA: 1, ESTADO_RESERVA: 'CREADA' },
      { COD_ESTADO_RESERVA: 2, ESTADO_RESERVA: 'CONFIRMADA' },
      { COD_ESTADO_RESERVA: 3, ESTADO_RESERVA: 'EN_PROCESO' },
      { COD_ESTADO_RESERVA: 4, ESTADO_RESERVA: 'CHECKOUT_SOLICITADO' },
      { COD_ESTADO_RESERVA: 5, ESTADO_RESERVA: 'FINALIZADA' },
      { COD_ESTADO_RESERVA: 6, ESTADO_RESERVA: 'CANCELADA' }
    ],
    reservations: [
      {
        COD_RESERVA: 1,
        COD_USUARIO: 33333333,
        COD_HABITACION: 3,
        FECHA_INICIO: addDays(0),
        FECHA_FIN: addDays(3),
        HUESPEDES: 2,
        TOTAL_HABITACION: 195000,
        TOTAL_SERVICIOS: 25000,
        TOTAL: 220000,
        COD_ESTADO_RESERVA: 3,
        UPDATED_AT: now
      },
      {
        COD_RESERVA: 2,
        COD_USUARIO: 33333333,
        COD_HABITACION: 2,
        FECHA_INICIO: addDays(5),
        FECHA_FIN: addDays(7),
        HUESPEDES: 2,
        TOTAL_HABITACION: 116000,
        TOTAL_SERVICIOS: 0,
        TOTAL: 116000,
        COD_ESTADO_RESERVA: 1,
        UPDATED_AT: now
      },
      {
        COD_RESERVA: 3,
        COD_USUARIO: 33333333,
        COD_HABITACION: 1,
        FECHA_INICIO: addDays(-10),
        FECHA_FIN: addDays(-8),
        HUESPEDES: 1,
        TOTAL_HABITACION: 84000,
        TOTAL_SERVICIOS: 14000,
        TOTAL: 98000,
        COD_ESTADO_RESERVA: 5,
        UPDATED_AT: addDays(-8)
      }
    ],
    reservationServices: [
      {
        COD_RESERVA_SERVICIO: 1,
        COD_RESERVA: 1,
        COD_SERVICIO: 1,
        FECHA_SERVICIO: addDays(1),
        HORA: 16,
        CANTIDAD: 1,
        PRECIO_UNIT: 25000,
        TOTAL: 25000,
        NOTA: 'Preferencia horario tarde',
        ESTADO: 'confirmado',
        CREATED_AT: addDays(-1),
        UPDATED_AT: addDays(-1)
      },
      {
        COD_RESERVA_SERVICIO: 2,
        COD_RESERVA: 3,
        COD_SERVICIO: 4,
        FECHA_SERVICIO: addDays(-9),
        HORA: 9,
        CANTIDAD: 1,
        PRECIO_UNIT: 14000,
        TOTAL: 14000,
        NOTA: 'Sin gluten',
        ESTADO: 'finalizado',
        CREATED_AT: addDays(-10),
        UPDATED_AT: addDays(-9)
      }
    ],
    reservationEvents: [
      { COD_EVENTO_RESERVA: 1, COD_RESERVA: 1, TIPO_EVENTO: 'CHECK_IN', FECHA_EVENTO: addDays(0), NOTAS: 'Check-in completado en recepcion', CREATED_BY: 22222222, CREATED_AT: addDays(0) }
    ],
    contacts: [
      {
        COD_CONTACTO: 1,
        COD_USUARIO: 33333333,
        NOMBRE: 'Gustavo Cliente',
        EMAIL: 'gustavo.cliente@example.com',
        TELEFONO: '999999999',
        ASUNTO: 'Consulta por estacionamiento',
        MENSAJE: 'Hola, quisiera confirmar si cuentan con estacionamiento techado para mi llegada.',
        CANAL_RESPUESTA: 'EMAIL',
        PRIORIDAD: 'MEDIA',
        FECHA_CREACION: addDays(-2),
        FECHA_RESPUESTA: addDays(-1),
        COD_EMPLEADO_ASIGNADO: 2,
        TIPO: 'CONSULTA',
        ESTADO: 'RESPONDIDO'
      }
    ],
    contactResponses: [
      {
        COD_RESPUESTA: 1,
        COD_CONTACTO: 1,
        COD_EMPLEADO: 2,
        MENSAJE: 'Hola Gustavo, si contamos con estacionamiento privado sin costo adicional para tu estadia.',
        CANAL_ENVIADO: 'EMAIL',
        FECHA_RESPUESTA: addDays(-1),
        ES_PUBLICA: 'Y'
      }
    ]
  };
}

let dbState = createInitialState();

function resetMockState() {
  dbState = createInitialState();
}

function verifySignedToken(token) {
  if (!token || typeof token !== 'string') return null;
  if (dbState.revokedTokens && dbState.revokedTokens.has(token)) return null;
  const parts = token.split('.');
  if (parts.length !== 5) return null;
  const [uidStr, iat36, exp36, nonce, sig] = parts;
  if (!uidStr || !iat36 || !exp36 || !nonce || !sig) return null;
  const payload = `${uidStr}.${iat36}.${exp36}.${nonce}`;
  const expectedSig = crypto.createHmac('sha256', config.appKey).update(payload).digest('base64url');
  const sigBuf = Buffer.from(sig);
  const expectedBuf = Buffer.from(expectedSig);
  if (sigBuf.length !== expectedBuf.length || !crypto.timingSafeEqual(sigBuf, expectedBuf)) {
    return null;
  }
  const uid = Number(uidStr);
  const iatMs = parseInt(iat36, 36) * 1000;
  const expMs = parseInt(exp36, 36) * 1000;
  if (!Number.isFinite(uid) || !Number.isFinite(iatMs) || !Number.isFinite(expMs)) {
    return null;
  }
  const revokedBefore = dbState.revokedUserBefore ? dbState.revokedUserBefore.get(uid) : null;
  if (revokedBefore && iatMs * 1 + 1000 < revokedBefore) {
    return null;
  }
  return { uid, iatMs, expMs };
}

function getUserRoles(userId) {
  const roleMap = new Map(dbState.roles.map((r) => [r.COD_ROL, r.NOMBRE_ROL]));
  return dbState.userRoles
    .filter((ur) => Number(ur.COD_USUARIO) === Number(userId))
    .map((ur) => roleMap.get(ur.COD_ROL))
    .filter(Boolean);
}

function formatUserRow(u) {
  if (!u) return null;
  const roles = getUserRoles(u.COD_USUARIO);
  return {
    COD_USUARIO: u.COD_USUARIO,
    NOMBRE_USUARIO: u.NOMBRE_USUARIO,
    APELLIDO1_USUARIO: u.APELLIDO1_USUARIO,
    APELLIDO2_USUARIO: u.APELLIDO2_USUARIO,
    EMAIL_USUARIO: u.EMAIL_USUARIO,
    TELEFONO_USUARIO: u.TELEFONO_USUARIO,
    CONTRASENA_HASH: u.CONTRASENA_HASH,
    ROLES: roles.join(',')
  };
}

function formatRoomRow(h) {
  const tipo = dbState.roomTypes.find((t) => t.COD_TIPO_HABITACION === h.COD_TIPO_HABITACION);
  const estado = dbState.roomStatuses.find((e) => e.COD_ESTADO_HABITACION === h.COD_ESTADO_HABITACION);
  const ocupante = h.COD_USUARIO_OCUPANTE
    ? dbState.users.find((u) => Number(u.COD_USUARIO) === Number(h.COD_USUARIO_OCUPANTE))
    : null;
  const activeRes = dbState.reservations
    .filter((r) => Number(r.COD_HABITACION) === Number(h.COD_HABITACION))
    .sort((a, b) => new Date(b.FECHA_INICIO) - new Date(a.FECHA_INICIO) || b.COD_RESERVA - a.COD_RESERVA)[0];
  const resEstado = activeRes
    ? dbState.reservationStatuses.find((s) => s.COD_ESTADO_RESERVA === activeRes.COD_ESTADO_RESERVA)?.ESTADO_RESERVA
    : null;
  const resUser = activeRes
    ? dbState.users.find((u) => Number(u.COD_USUARIO) === Number(activeRes.COD_USUARIO))
    : null;

  return {
    ID: h.COD_HABITACION,
    NUMERO: h.NRO_HABITACION,
    CAPACIDAD: h.CAPACIDAD,
    PRECIO_BASE: h.PRECIO_BASE,
    TIPO: tipo ? tipo.TIPO_HABITACION : null,
    ESTADO: estado ? estado.ESTADO_HABITACION : null,
    OCUPANTE_ID: ocupante ? ocupante.COD_USUARIO : h.COD_USUARIO_OCUPANTE,
    OCUPANTE_NOMBRE: ocupante ? `${ocupante.NOMBRE_USUARIO} ${ocupante.APELLIDO1_USUARIO}`.trim() : null,
    OCUPANTE_EMAIL: ocupante ? ocupante.EMAIL_USUARIO : null,
    RES_ID: activeRes ? activeRes.COD_RESERVA : null,
    RES_USUARIO_ID: activeRes ? activeRes.COD_USUARIO : null,
    RES_FECHA_INICIO: activeRes ? activeRes.FECHA_INICIO : null,
    RES_FECHA_FIN: activeRes ? activeRes.FECHA_FIN : null,
    RES_ESTADO: resEstado,
    RES_HUESPEDES: activeRes ? activeRes.HUESPEDES : null,
    RES_USUARIO_NOMBRE: resUser ? `${resUser.NOMBRE_USUARIO} ${resUser.APELLIDO1_USUARIO}`.trim() : null,
    RES_USUARIO_EMAIL: resUser ? resUser.EMAIL_USUARIO : null
  };
}

function formatServiceRow(s) {
  const tipo = dbState.serviceTypes.find((t) => t.COD_TIPO_SERVICIO === s.COD_TIPO_SERVICIO);
  return {
    ...s,
    TIPO_SERVICIO: tipo ? tipo.NOMBRE : null,
    TIPO: tipo ? tipo.NOMBRE : null
  };
}

function formatProductRow(p) {
  const tipo = dbState.serviceTypes.find((t) => t.COD_TIPO_SERVICIO === p.COD_TIPO_SERVICIO);
  const umbral = p.UMBRAL_ALERTA !== null && p.UMBRAL_ALERTA !== undefined ? Number(p.UMBRAL_ALERTA) : null;
  const alerta = umbral !== null && Number(p.STOCK_PRODUCTO) <= umbral ? 1 : 0;
  return {
    ...p,
    TIPO_SERVICIO: tipo ? tipo.NOMBRE : null,
    TIPO_PRODUCTO: tipo ? tipo.NOMBRE : null,
    ALERTA_ACTIVA: alerta
  };
}

function formatProviderRow(p) {
  const reg = dbState.regions.find((r) => Number(r.COD_REGION) === Number(p.COD_REGION));
  const city = dbState.cities.find((c) => Number(c.COD_CIUDAD) === Number(p.COD_CIUDAD));
  return {
    ...p,
    REGION: reg ? reg.REGION : null,
    CIUDAD: city ? city.CIUDAD : null
  };
}

function formatReservationRow(r) {
  const h = dbState.rooms.find((rm) => Number(rm.COD_HABITACION) === Number(r.COD_HABITACION));
  const th = h ? dbState.roomTypes.find((t) => t.COD_TIPO_HABITACION === h.COD_TIPO_HABITACION) : null;
  const er = dbState.reservationStatuses.find((e) => e.COD_ESTADO_RESERVA === r.COD_ESTADO_RESERVA);
  const u = dbState.users.find((us) => Number(us.COD_USUARIO) === Number(r.COD_USUARIO));
  return {
    COD_RESERVA: r.COD_RESERVA,
    COD_USUARIO: r.COD_USUARIO,
    COD_HABITACION: r.COD_HABITACION,
    NRO_HABITACION: h ? h.NRO_HABITACION : null,
    TIPO_HABITACION: th ? th.TIPO_HABITACION : null,
    ESTADO_RESERVA: er ? er.ESTADO_RESERVA : null,
    NOMBRE_USUARIO: u ? u.NOMBRE_USUARIO : null,
    APELLIDO1_USUARIO: u ? u.APELLIDO1_USUARIO : null,
    APELLIDO2_USUARIO: u ? u.APELLIDO2_USUARIO : null,
    EMAIL_USUARIO: u ? u.EMAIL_USUARIO : null,
    FECHA_INICIO: r.FECHA_INICIO,
    FECHA_FIN: r.FECHA_FIN,
    HUESPEDES: r.HUESPEDES,
    TOTAL_HABITACION: r.TOTAL_HABITACION,
    TOTAL_SERVICIOS: r.TOTAL_SERVICIOS,
    TOTAL: r.TOTAL,
    COD_ESTADO_RESERVA: r.COD_ESTADO_RESERVA
  };
}

function recalcReservationTotals(reservaId) {
  const res = dbState.reservations.find((r) => Number(r.COD_RESERVA) === Number(reservaId));
  if (!res) return;
  const servTotal = dbState.reservationServices
    .filter((rs) => Number(rs.COD_RESERVA) === Number(reservaId) && String(rs.ESTADO || '').toLowerCase() !== 'cancelado')
    .reduce((acc, rs) => acc + Number(rs.TOTAL || 0), 0);
  res.TOTAL_SERVICIOS = servTotal;
  res.TOTAL = Number(res.TOTAL_HABITACION || 0) + servTotal;
  res.UPDATED_AT = new Date();
}

function resolveUser(binds = {}, name) {
  return binds[name];
}

function parseDate(d) {
  if (!d) return null;
  const dt = new Date(d);
  return Number.isNaN(dt.getTime()) ? null : dt;
}

function inDateRange(dateVal, desde, hasta) {
  if (!dateVal) return true;
  const dt = new Date(dateVal);
  if (Number.isNaN(dt.getTime())) return true;
  if (desde && dt < new Date(desde)) return false;
  if (hasta) {
    const end = new Date(hasta);
    end.setHours(23, 59, 59, 999);
    if (dt > end) return false;
  }
  return true;
}

function executeProc(procName, binds = {}) {
  switch (procName) {
    case 'JRGY_PRO_AUTH_LOGIN': {
      const email = String(binds.email || '').trim().toLowerCase();
      const user = dbState.users.find((u) => String(u.EMAIL_USUARIO || '').toLowerCase() === email);
      return { outBinds: { cursor: makeCursor(user ? [user] : []) } };
    }

    case 'JRGY_PRO_USUARIO_GET': {
      const id = Number(binds.id);
      const user = dbState.users.find((u) => Number(u.COD_USUARIO) === id);
      return { outBinds: { cursor: makeCursor(user ? [formatUserRow(user)] : []) } };
    }

    case 'JRGY_PRO_USUARIO_LISTAR': {
      const rows = dbState.users.map(formatUserRow);
      return { outBinds: { cursor: makeCursor(rows) } };
    }

    case 'JRGY_PRO_USUARIO_CREAR': {
      const codUsuario = Number(binds.codUsuario);
      const email = String(binds.email || '').trim();
      const roleNames = JSON.parse(binds.rolesJson || '["USER"]').map((r) => String(r).trim().toUpperCase());

      if (dbState.users.some((u) => Number(u.COD_USUARIO) === codUsuario)) {
        throw makeError('El RUT ya está registrado', 20011);
      }
      if (dbState.users.some((u) => String(u.EMAIL_USUARIO || '').toLowerCase() === email.toLowerCase())) {
        throw makeError('El correo ya está registrado', 20093);
      }
      const matchedRoles = roleNames.map((rn) => dbState.roles.find((r) => r.NOMBRE_ROL.toUpperCase() === rn));
      if (matchedRoles.some((r) => !r)) {
        throw makeError('Rol solicitado no existe en catálogo.', 20092);
      }

      dbState.users.push({
        COD_USUARIO: codUsuario,
        NOMBRE_USUARIO: binds.name,
        APELLIDO1_USUARIO: binds.ap1,
        APELLIDO2_USUARIO: binds.ap2 || null,
        TELEFONO_USUARIO: binds.tel || null,
        EMAIL_USUARIO: email,
        CONTRASENA_HASH: binds.passwordHash,
        COD_ESTADO_USUARIO: 1
      });

      matchedRoles.forEach((r) => {
        dbState.userRoles.push({ COD_USUARIO: codUsuario, COD_ROL: r.COD_ROL });
      });

      return { outBinds: { id: [codUsuario] } };
    }

    case 'JRGY_PRO_USUARIO_ACTUALIZAR': {
      const id = Number(binds.id);
      const user = dbState.users.find((u) => Number(u.COD_USUARIO) === id);
      if (!user) throw makeError('Usuario no encontrado', 20094);

      const email = String(binds.email || '').trim();
      if (dbState.users.some((u) => Number(u.COD_USUARIO) !== id && String(u.EMAIL_USUARIO || '').toLowerCase() === email.toLowerCase())) {
        throw makeError('El correo ya está registrado', 20093);
      }

      const roleNames = JSON.parse(binds.rolesJson || '["USER"]').map((r) => String(r).trim().toUpperCase());
      const matchedRoles = roleNames.map((rn) => dbState.roles.find((r) => r.NOMBRE_ROL.toUpperCase() === rn));
      if (matchedRoles.some((r) => !r)) {
        throw makeError('Rol solicitado no existe en catálogo.', 20092);
      }

      user.NOMBRE_USUARIO = binds.name;
      user.APELLIDO1_USUARIO = binds.ap1;
      user.APELLIDO2_USUARIO = binds.ap2 || null;
      user.TELEFONO_USUARIO = binds.tel || null;
      user.EMAIL_USUARIO = email;
      if (binds.passHash) user.CONTRASENA_HASH = binds.passHash;

      dbState.userRoles = dbState.userRoles.filter((ur) => Number(ur.COD_USUARIO) !== id);
      matchedRoles.forEach((r) => {
        dbState.userRoles.push({ COD_USUARIO: id, COD_ROL: r.COD_ROL });
      });

      return { outBinds: {} };
    }

    case 'JRGY_PRO_USUARIO_ELIMINAR': {
      const id = Number(binds.id);
      const idx = dbState.users.findIndex((u) => Number(u.COD_USUARIO) === id);
      if (idx === -1) throw makeError('Usuario no encontrado', 20094);
      dbState.users.splice(idx, 1);
      dbState.userRoles = dbState.userRoles.filter((ur) => Number(ur.COD_USUARIO) !== id);
      dbState.tokens = dbState.tokens.filter((t) => Number(t.user_id) !== id);
      if (dbState.revokedUserBefore) dbState.revokedUserBefore.set(id, Date.now());
      return { outBinds: {} };
    }

    case 'JRGY_PRO_ROL_LISTAR': {
      return { outBinds: { cursor: makeCursor([...dbState.roles]) } };
    }

    case 'JRGY_PRO_ROL_CREAR': {
      const name = String(binds.name || '').trim().toUpperCase();
      if (dbState.roles.some((r) => r.NOMBRE_ROL.toUpperCase() === name)) {
        throw makeError('Rol duplicado', 20095);
      }
      dbState.seq.rol += 1;
      dbState.roles.push({ COD_ROL: dbState.seq.rol, NOMBRE_ROL: name });
      return { outBinds: {} };
    }

    case 'JRGY_PRO_ROL_ELIMINAR': {
      const id = Number(binds.id);
      const idx = dbState.roles.findIndex((r) => Number(r.COD_ROL) === id);
      if (idx === -1) throw makeError('Rol no encontrado', 20020);
      dbState.roles.splice(idx, 1);
      dbState.userRoles = dbState.userRoles.filter((ur) => Number(ur.COD_ROL) !== id);
      return { outBinds: {} };
    }

    case 'JRGY_PRO_SOLICITUD_CREAR': {
      dbState.seq.solicitud += 1;
      dbState.adminRequests.push({
        ID: dbState.seq.solicitud,
        COD_SOLICITUD: dbState.seq.solicitud,
        COD_USUARIO: Number(binds.userId),
        MOTIVO: binds.motivo,
        ESTADO: 'pending',
        CREATED_AT: new Date()
      });
      return { outBinds: {} };
    }

    case 'JRGY_PRO_SOLICITUD_LISTAR': {
      const rows = dbState.adminRequests.map((req) => {
        const u = dbState.users.find((us) => Number(us.COD_USUARIO) === Number(req.COD_USUARIO));
        return {
          ...req,
          EMAIL_USUARIO: u ? u.EMAIL_USUARIO : null,
          NOMBRE_USUARIO: u ? `${u.NOMBRE_USUARIO} ${u.APELLIDO1_USUARIO}`.trim() : null
        };
      });
      return { outBinds: { cursor: makeCursor(rows) } };
    }

    case 'JRGY_PRO_SOLICITUD_RESOLVER': {
      const id = Number(binds.id);
      const reqItem = dbState.adminRequests.find((r) => Number(r.ID) === id || Number(r.COD_SOLICITUD) === id);
      if (!reqItem) throw makeError('Solicitud no encontrada', 20097);
      if (reqItem.ESTADO !== 'pending') throw makeError('La solicitud ya fue resuelta', 20096);
      reqItem.ESTADO = binds.estado;
      reqItem.RESUELTO_POR = binds.approver;
      if (binds.estado === 'approved') {
        const adminRole = dbState.roles.find((r) => r.NOMBRE_ROL.toUpperCase() === 'ADMIN');
        if (adminRole && !dbState.userRoles.some((ur) => Number(ur.COD_USUARIO) === Number(reqItem.COD_USUARIO) && ur.COD_ROL === adminRole.COD_ROL)) {
          dbState.userRoles.push({ COD_USUARIO: reqItem.COD_USUARIO, COD_ROL: adminRole.COD_ROL });
        }
      }
      return { outBinds: {} };
    }

    case 'JRGY_PRO_TIPO_HAB_LISTAR': {
      const rows = [...dbState.roomTypes]
        .sort((a, b) => a.TIPO_HABITACION.localeCompare(b.TIPO_HABITACION))
        .map((t) => ({ ID: t.COD_TIPO_HABITACION, TIPO: t.TIPO_HABITACION }));
      return { outBinds: { cur: makeCursor(rows) } };
    }

    case 'JRGY_PRO_TIPO_HAB_CREAR': {
      const nombre = String(binds.nombre || '').trim().toUpperCase();
      if (!nombre) throw makeError('Nombre de tipo requerido', 20121);
      if (dbState.roomTypes.some((t) => t.TIPO_HABITACION.toUpperCase() === nombre)) {
        throw makeError('El tipo ya existe', 1);
      }
      dbState.seq.tipoHab += 1;
      dbState.roomTypes.push({ COD_TIPO_HABITACION: dbState.seq.tipoHab, TIPO_HABITACION: nombre });
      return { outBinds: { id: [dbState.seq.tipoHab] } };
    }

    case 'JRGY_PRO_HABITACION_LISTAR': {
      const rows = dbState.rooms.map(formatRoomRow);
      return { outBinds: { cursor: makeCursor(rows) } };
    }

    case 'JRGY_PRO_HAB_OBTENER': {
      const id = Number(binds.id);
      const room = dbState.rooms.find((r) => Number(r.COD_HABITACION) === id);
      return { outBinds: { cur: makeCursor(room ? [formatRoomRow(room)] : []) } };
    }

    case 'JRGY_PRO_HAB_CREAR': {
      const numero = Number(binds.numero);
      if (dbState.rooms.some((r) => Number(r.NRO_HABITACION) === numero)) {
        throw makeError('Número de habitación ya existe', 20100);
      }
      const tipoStr = String(binds.tipo || '').trim().toUpperCase();
      let tipoObj = dbState.roomTypes.find((t) => t.TIPO_HABITACION.toUpperCase() === tipoStr);
      if (!tipoObj) {
        dbState.seq.tipoHab += 1;
        tipoObj = { COD_TIPO_HABITACION: dbState.seq.tipoHab, TIPO_HABITACION: tipoStr };
        dbState.roomTypes.push(tipoObj);
      }
      const estadoStr = String(binds.estado || 'LIBRE').trim().toUpperCase();
      const normalizedEstado = estadoStr === 'ACTIVO' ? 'LIBRE' : estadoStr;
      const estadoObj = dbState.roomStatuses.find((e) => e.ESTADO_HABITACION.toUpperCase() === normalizedEstado) || dbState.roomStatuses[0];

      dbState.seq.hab += 1;
      const newRoom = {
        COD_HABITACION: dbState.seq.hab,
        NRO_HABITACION: numero,
        CAPACIDAD: Number(binds.capacidad || 1),
        PRECIO_BASE: Number(binds.precio || 0),
        COD_TIPO_HABITACION: tipoObj.COD_TIPO_HABITACION,
        COD_ESTADO_HABITACION: estadoObj.COD_ESTADO_HABITACION,
        COD_USUARIO_OCUPANTE: binds.ocupante ? Number(binds.ocupante) : null
      };
      dbState.rooms.push(newRoom);
      return { outBinds: { id: [newRoom.COD_HABITACION] } };
    }

    case 'JRGY_PRO_HAB_ACTUALIZAR': {
      const id = Number(binds.id);
      const room = dbState.rooms.find((r) => Number(r.COD_HABITACION) === id);
      if (!room) throw makeError('Habitación no encontrada', 20103);

      const numero = Number(binds.numero);
      if (dbState.rooms.some((r) => Number(r.COD_HABITACION) !== id && Number(r.NRO_HABITACION) === numero)) {
        throw makeError('Número de habitación ya existe', 20100);
      }
      const tipoStr = String(binds.tipo || '').trim().toUpperCase();
      const tipoObj = dbState.roomTypes.find((t) => t.TIPO_HABITACION.toUpperCase() === tipoStr);
      const estadoStr = String(binds.estado || 'LIBRE').trim().toUpperCase();
      const normalizedEstado = estadoStr === 'ACTIVO' ? 'LIBRE' : estadoStr;
      const estadoObj = dbState.roomStatuses.find((e) => e.ESTADO_HABITACION.toUpperCase() === normalizedEstado);
      if (!tipoObj || !estadoObj) throw makeError('Tipo o estado de habitación no encontrado', 20102);

      room.NRO_HABITACION = numero;
      room.CAPACIDAD = Number(binds.capacidad || 1);
      room.PRECIO_BASE = Number(binds.precio || 0);
      room.COD_TIPO_HABITACION = tipoObj.COD_TIPO_HABITACION;
      room.COD_ESTADO_HABITACION = estadoObj.COD_ESTADO_HABITACION;
      room.COD_USUARIO_OCUPANTE = binds.ocupante ? Number(binds.ocupante) : null;
      return { outBinds: {} };
    }

    case 'JRGY_PRO_HAB_CAMBIAR_ESTADO': {
      const id = Number(binds.id);
      const room = dbState.rooms.find((r) => Number(r.COD_HABITACION) === id);
      if (!room) throw makeError('Habitación no encontrada', 20103);
      const estadoStr = String(binds.estado || '').trim().toUpperCase();
      const estadoObj = dbState.roomStatuses.find((e) => e.ESTADO_HABITACION.toUpperCase() === estadoStr);
      if (!estadoObj) throw makeError('Estado de habitación no encontrado', 20102);
      room.COD_ESTADO_HABITACION = estadoObj.COD_ESTADO_HABITACION;
      return { outBinds: {} };
    }

    case 'JRGY_PRO_HAB_BORRAR': {
      const id = Number(binds.id);
      const idx = dbState.rooms.findIndex((r) => Number(r.COD_HABITACION) === id);
      if (idx === -1) throw makeError('Habitación no encontrada', 20103);
      if (dbState.reservations.some((res) => Number(res.COD_HABITACION) === id)) {
        throw makeError('No se puede eliminar: habitación tiene reservas asociadas', 20104);
      }
      dbState.rooms.splice(idx, 1);
      return { outBinds: {} };
    }

    case 'JRGY_PRO_CAT_SERVPROD_LISTAR': {
      const rows = dbState.serviceTypes.map((t) => ({ TIPO: t.NOMBRE }));
      return { outBinds: { cur: makeCursor(rows) } };
    }

    case 'JRGY_PRO_SERVICIO_LISTAR': {
      const includeInactive = Number(binds.includeInactive) === 1;
      const list = dbState.services
        .filter((s) => includeInactive || String(s.ESTADO || '').toLowerCase() === 'activo')
        .map(formatServiceRow);
      return { outBinds: { cursor: makeCursor(list) } };
    }

    case 'JRGY_PRO_SERVICIO_HORARIOS_LISTAR': {
      return { outBinds: { cursor: makeCursor([...dbState.serviceSchedules]) } };
    }

    case 'JRGY_PRO_SERVICIO_OBTENER': {
      const id = Number(binds.id);
      const svc = dbState.services.find((s) => Number(s.COD_SERVICIO) === id);
      const hors = dbState.serviceSchedules.filter((h) => Number(h.COD_SERVICIO) === id);
      return {
        outBinds: {
          curServ: makeCursor(svc ? [formatServiceRow(svc)] : []),
          curHor: makeCursor(hors)
        }
      };
    }

    case 'JRGY_PRO_SERVICIO_CREAR': {
      dbState.seq.serv += 1;
      const newId = dbState.seq.serv;
      const newSvc = {
        COD_SERVICIO: newId,
        NOMBRE: binds.nombre,
        DESCRIPCION: binds.descripcion || null,
        PRECIO: Number(binds.precio || 0),
        COD_TIPO_SERVICIO: binds.tipo ? Number(binds.tipo) : null,
        ESTADO: binds.estado || 'activo',
        ES_DESTACADO: binds.destacado || 'N',
        ORDEN: binds.orden ?? null,
        CREATED_AT: new Date(),
        UPDATED_AT: new Date()
      };
      dbState.services.push(newSvc);

      const horarios = JSON.parse(binds.horariosJson || '[]');
      horarios.forEach((h) => {
        dbState.seq.horario += 1;
        dbState.serviceSchedules.push({
          COD_HORARIO: dbState.seq.horario,
          COD_SERVICIO: newId,
          HORA_INICIO: h.inicio,
          HORA_FIN: h.fin
        });
      });

      return { outBinds: { id: [newId] } };
    }

    case 'JRGY_PRO_SERVICIO_ACTUALIZAR': {
      const id = Number(binds.id);
      const svc = dbState.services.find((s) => Number(s.COD_SERVICIO) === id);
      if (!svc) throw makeError('Servicio no encontrado', 20082);
      svc.NOMBRE = binds.nombre;
      svc.DESCRIPCION = binds.descripcion || null;
      svc.PRECIO = Number(binds.precio || 0);
      svc.COD_TIPO_SERVICIO = binds.tipo ? Number(binds.tipo) : null;
      svc.ESTADO = binds.estado || 'activo';
      svc.ES_DESTACADO = binds.destacado || 'N';
      svc.ORDEN = binds.orden ?? null;
      svc.UPDATED_AT = new Date();

      dbState.serviceSchedules = dbState.serviceSchedules.filter((h) => Number(h.COD_SERVICIO) !== id);
      const horarios = JSON.parse(binds.horariosJson || '[]');
      horarios.forEach((h) => {
        dbState.seq.horario += 1;
        dbState.serviceSchedules.push({
          COD_HORARIO: dbState.seq.horario,
          COD_SERVICIO: id,
          HORA_INICIO: h.inicio,
          HORA_FIN: h.fin
        });
      });
      return { outBinds: {} };
    }

    case 'JRGY_PRO_SERVICIO_CAMBIAR_ESTADO': {
      const id = Number(binds.id);
      const svc = dbState.services.find((s) => Number(s.COD_SERVICIO) === id);
      if (!svc) throw makeError('Servicio no encontrado', 20082);
      svc.ESTADO = binds.estado;
      svc.UPDATED_AT = new Date();
      return { outBinds: {} };
    }

    case 'JRGY_PRO_SERVICIO_BORRAR': {
      const id = Number(binds.id);
      const idx = dbState.services.findIndex((s) => Number(s.COD_SERVICIO) === id);
      if (idx === -1) throw makeError('Servicio no encontrado', 20082);
      if (dbState.reservationServices.some((rs) => Number(rs.COD_SERVICIO) === id)) {
        throw makeError('No se puede eliminar: servicio con reservas asociadas', 20098);
      }
      dbState.services.splice(idx, 1);
      dbState.serviceSchedules = dbState.serviceSchedules.filter((h) => Number(h.COD_SERVICIO) !== id);
      return { outBinds: {} };
    }

    case 'JRGY_PRO_PAQ_SERV_LISTAR': {
      const id = Number(binds.id);
      const items = dbState.paqueteServicios
        .filter((ps) => Number(ps.COD_PAQUETE) === id)
        .map((ps) => {
          const s = dbState.services.find((sv) => Number(sv.COD_SERVICIO) === Number(ps.COD_SERVICIO_INCL));
          const tipo = s ? dbState.serviceTypes.find((t) => t.COD_TIPO_SERVICIO === s.COD_TIPO_SERVICIO) : null;
          return {
            COD_SERVICIO_INCL: ps.COD_SERVICIO_INCL,
            NOMBRE: s ? s.NOMBRE : null,
            TIPO: tipo ? tipo.NOMBRE : null,
            PRECIO: s ? s.PRECIO : 0
          };
        });
      return { outBinds: { cur: makeCursor(items) } };
    }

    case 'JRGY_PRO_PAQ_SERV_REEMPLAZAR': {
      const id = Number(binds.id);
      const items = JSON.parse(binds.itemsJson || '[]');
      dbState.paqueteServicios = dbState.paqueteServicios.filter((ps) => Number(ps.COD_PAQUETE) !== id);
      items.forEach((it) => {
        if (it.servicioId) {
          dbState.paqueteServicios.push({ COD_PAQUETE: id, COD_SERVICIO_INCL: Number(it.servicioId) });
        }
      });
      return { outBinds: {} };
    }

    case 'JRGY_PRO_PRODUCTO_LISTAR': {
      return { outBinds: { cur: makeCursor(dbState.products.map(formatProductRow)) } };
    }

    case 'JRGY_PRO_PRODUCTO_CREAR': {
      dbState.seq.prod += 1;
      const newProd = {
        COD_PRODUCTO: dbState.seq.prod,
        NOMBRE_PRODUCTO: binds.nombre,
        COD_TIPO_SERVICIO: binds.tipo ? Number(binds.tipo) : null,
        PRECIO_PRODUCTO: Number(binds.precio || 0),
        CANTIDAD_PRODUCTO: Number(binds.cantidad || 0),
        STOCK_PRODUCTO: Number(binds.stock || 0),
        UMBRAL_ALERTA: binds.umbral !== undefined && binds.umbral !== null ? Number(binds.umbral) : null
      };
      dbState.products.push(newProd);
      return { outBinds: { id: [newProd.COD_PRODUCTO] } };
    }

    case 'JRGY_PRO_PRODUCTO_ACTUALIZAR': {
      const id = Number(binds.id);
      const prod = dbState.products.find((p) => Number(p.COD_PRODUCTO) === id);
      if (!prod) throw makeError('Producto no encontrado', 20082);
      prod.NOMBRE_PRODUCTO = binds.nombre;
      prod.COD_TIPO_SERVICIO = binds.tipo ? Number(binds.tipo) : null;
      prod.PRECIO_PRODUCTO = Number(binds.precio || 0);
      prod.CANTIDAD_PRODUCTO = Number(binds.cantidad || 0);
      prod.STOCK_PRODUCTO = Number(binds.stock || 0);
      prod.UMBRAL_ALERTA = binds.umbral !== undefined && binds.umbral !== null ? Number(binds.umbral) : null;
      return { outBinds: {} };
    }

    case 'JRGY_PRO_PRODUCTO_BORRAR': {
      const id = Number(binds.id);
      const idx = dbState.products.findIndex((p) => Number(p.COD_PRODUCTO) === id);
      if (idx === -1) throw makeError('Producto no encontrado', 20082);
      dbState.products.splice(idx, 1);
      return { outBinds: {} };
    }

    case 'JRGY_PRO_SERVICIO_PRODUCTO_LISTAR': {
      const sid = Number(binds.sid);
      const rows = dbState.serviceProducts
        .filter((sp) => Number(sp.COD_SERVICIO) === sid)
        .map((sp) => {
          const p = dbState.products.find((pr) => Number(pr.COD_PRODUCTO) === Number(sp.COD_PRODUCTO));
          const umbral = p?.UMBRAL_ALERTA ?? null;
          const alerta = umbral !== null && Number(p?.STOCK_PRODUCTO) <= umbral ? 1 : 0;
          return {
            COD_SERVICIO: sid,
            COD_PRODUCTO: sp.COD_PRODUCTO,
            NOMBRE_PRODUCTO: p ? p.NOMBRE_PRODUCTO : null,
            CANTIDAD_BASE: sp.CANTIDAD_BASE,
            PRECIO_EXTRA: sp.PRECIO_EXTRA,
            STOCK_PRODUCTO: p ? p.STOCK_PRODUCTO : 0,
            UMBRAL_ALERTA: umbral,
            ALERTA_ACTIVA: alerta
          };
        });
      return { outBinds: { cur: makeCursor(rows) } };
    }

    case 'JRGY_PRO_SERVICIO_PRODUCTO_REEMPLAZAR': {
      const sid = Number(binds.sid);
      if (!dbState.services.some((s) => Number(s.COD_SERVICIO) === sid)) {
        throw makeError('Servicio no encontrado', 20082);
      }
      const items = JSON.parse(binds.itemsJson || '[]');
      dbState.serviceProducts = dbState.serviceProducts.filter((sp) => Number(sp.COD_SERVICIO) !== sid);
      items.forEach((it) => {
        if (it.productoId) {
          dbState.serviceProducts.push({
            COD_SERVICIO: sid,
            COD_PRODUCTO: Number(it.productoId),
            CANTIDAD_BASE: Number(it.cantidad || 1),
            PRECIO_EXTRA: it.precioExtra ?? null
          });
        }
      });
      return { outBinds: {} };
    }

    case 'JRGY_PRO_PROVEEDOR_LISTAR': {
      return { outBinds: { cur: makeCursor(dbState.providers.map(formatProviderRow)) } };
    }

    case 'JRGY_PRO_PROVEEDOR_CREAR': {
      dbState.seq.prov += 1;
      const newProv = {
        COD_PROVEEDOR: dbState.seq.prov,
        NOMBRE_PROVEEDOR: binds.nombre,
        DIRECCION_PROVEEDOR: binds.direccion || null,
        TELEFONO_PROVEEDOR: binds.telefono || null,
        CORREO: binds.correo || null,
        COD_REGION: binds.region ? Number(binds.region) : null,
        COD_CIUDAD: binds.ciudad ? Number(binds.ciudad) : null
      };
      dbState.providers.push(newProv);
      return { outBinds: { id: [newProv.COD_PROVEEDOR] } };
    }

    case 'JRGY_PRO_PROVEEDOR_ACTUALIZAR': {
      const id = Number(binds.id);
      const prov = dbState.providers.find((p) => Number(p.COD_PROVEEDOR) === id);
      if (!prov) throw makeError('Proveedor no encontrado', 20026);
      prov.NOMBRE_PROVEEDOR = binds.nombre;
      prov.DIRECCION_PROVEEDOR = binds.direccion || null;
      prov.TELEFONO_PROVEEDOR = binds.telefono || null;
      if (binds.correo !== undefined) prov.CORREO = binds.correo || null;
      prov.COD_REGION = binds.region ? Number(binds.region) : null;
      prov.COD_CIUDAD = binds.ciudad ? Number(binds.ciudad) : null;
      return { outBinds: {} };
    }

    case 'JRGY_PRO_PROVEEDOR_BORRAR': {
      const id = Number(binds.id);
      const idx = dbState.providers.findIndex((p) => Number(p.COD_PROVEEDOR) === id);
      if (idx === -1) throw makeError('Proveedor no encontrado', 20026);
      dbState.providers.splice(idx, 1);
      return { outBinds: {} };
    }

    case 'JRGY_PRO_PEDIDO_LISTAR': {
      const rows = dbState.purchases.map((p) => ({
        COD_PEDIDO: p.COD_PEDIDO,
        VALOR_TOTAL: p.VALOR_TOTAL,
        FECHA_PEDIDO: p.FECHA_PEDIDO,
        COD_EMPLEADO: p.COD_EMPLEADO
      }));
      return { outBinds: { cur: makeCursor(rows) } };
    }

    case 'JRGY_PRO_PEDIDO_OBTENER': {
      const id = Number(binds.id);
      const ped = dbState.purchases.find((p) => Number(p.COD_PEDIDO) === id);
      return {
        outBinds: {
          curPed: makeCursor(ped ? [{ VALOR_TOTAL: ped.VALOR_TOTAL, FECHA_PEDIDO: ped.FECHA_PEDIDO, COD_EMPLEADO: ped.COD_EMPLEADO }] : []),
          curDet: makeCursor(ped ? ped.DETALLE : [])
        }
      };
    }

    case 'JRGY_PRO_PEDIDO_CREAR': {
      const detalle = JSON.parse(binds.detalleJson || '[]');
      dbState.seq.pedido += 1;
      const items = detalle.map((d) => {
        const prod = d.productoId
          ? dbState.products.find((p) => Number(p.COD_PRODUCTO) === Number(d.productoId))
          : null;
        if (prod) {
          prod.STOCK_PRODUCTO = Number(prod.STOCK_PRODUCTO || 0) + Number(d.cantidad || 0);
        }
        const total = Number(d.cantidad || 0) * Number(d.precioCompra || 0);
        return {
          COD_PROVEEDOR: d.proveedorId,
          COD_PRODUCTO: d.productoId,
          NOMBRE_PRODUCTO: d.nombreProducto || prod?.NOMBRE_PRODUCTO || null,
          CANTIDAD_PRODUCTO: Number(d.cantidad || 0),
          PRECIO_COMPRA: Number(d.precioCompra || 0),
          PRECIO_TOTAL: total
        };
      });
      const valorTotal = items.reduce((acc, it) => acc + it.PRECIO_TOTAL, 0);
      dbState.purchases.push({
        COD_PEDIDO: dbState.seq.pedido,
        VALOR_TOTAL: valorTotal,
        FECHA_PEDIDO: new Date(),
        COD_EMPLEADO: binds.empId || null,
        DETALLE: items
      });
      return { outBinds: { pid: [dbState.seq.pedido] } };
    }

    case 'JRGY_PRO_DEP_LISTAR': {
      const rows = dbState.departments.map((d) => {
        const emps = dbState.employees.filter((e) => Number(e.COD_DEPARTAMENTO) === Number(d.COD_DEPARTAMENTO));
        const jefe = d.JEFE_EMPLEADO_ID ? dbState.employees.find((e) => Number(e.COD_EMPLEADO) === Number(d.JEFE_EMPLEADO_ID)) : null;
        return {
          COD_DEPARTAMENTO: d.COD_DEPARTAMENTO,
          NOMBRE: d.NOMBRE,
          JEFE_EMPLEADO_ID: d.JEFE_EMPLEADO_ID,
          JEFE_RUT: jefe ? jefe.COD_USUARIO : null,
          PRESUPUESTO: d.PRESUPUESTO,
          EMPLEADOS_ASIGNADOS: emps.length,
          SUELDO_TOTAL: emps.reduce((acc, e) => acc + Number(e.SUELDO_BASE || 0), 0)
        };
      });
      return { outBinds: { cur: makeCursor(rows) } };
    }

    case 'JRGY_PRO_DEP_OBTENER': {
      const id = Number(binds.id);
      const d = dbState.departments.find((dep) => Number(dep.COD_DEPARTAMENTO) === id);
      if (!d) return { outBinds: { cur: makeCursor([]) } };
      const emps = dbState.employees.filter((e) => Number(e.COD_DEPARTAMENTO) === id);
      return {
        outBinds: {
          cur: makeCursor([
            {
              COD_DEPARTAMENTO: d.COD_DEPARTAMENTO,
              NOMBRE: d.NOMBRE,
              JEFE_EMPLEADO_ID: d.JEFE_EMPLEADO_ID,
              PRESUPUESTO: d.PRESUPUESTO,
              SUELDO_TOTAL: emps.reduce((acc, e) => acc + Number(e.SUELDO_BASE || 0), 0)
            }
          ])
        }
      };
    }

    case 'JRGY_PRO_DEP_CREAR': {
      dbState.seq.dep += 1;
      const newDep = {
        COD_DEPARTAMENTO: dbState.seq.dep,
        NOMBRE: binds.nombre,
        JEFE_EMPLEADO_ID: binds.jefe ? Number(binds.jefe) : null,
        PRESUPUESTO: binds.presupuesto ?? null
      };
      dbState.departments.push(newDep);
      return { outBinds: { id: [newDep.COD_DEPARTAMENTO] } };
    }

    case 'JRGY_PRO_DEP_ACTUALIZAR': {
      const id = Number(binds.id);
      const d = dbState.departments.find((dep) => Number(dep.COD_DEPARTAMENTO) === id);
      if (!d) throw makeError('Departamento no encontrado', 20103);
      d.NOMBRE = binds.nombre;
      d.JEFE_EMPLEADO_ID = binds.jefe ? Number(binds.jefe) : null;
      if (binds.presupuesto !== undefined && binds.presupuesto !== null) {
        d.PRESUPUESTO = binds.presupuesto;
      }
      return { outBinds: {} };
    }

    case 'JRGY_PRO_DEP_BORRAR': {
      const id = Number(binds.id);
      const idx = dbState.departments.findIndex((dep) => Number(dep.COD_DEPARTAMENTO) === id);
      if (idx === -1) throw makeError('Departamento no encontrado', 20103);
      dbState.departments.splice(idx, 1);
      dbState.employees.forEach((e) => {
        if (Number(e.COD_DEPARTAMENTO) === id) e.COD_DEPARTAMENTO = null;
      });
      return { outBinds: {} };
    }

    case 'JRGY_PRO_DEP_ASIGNAR_EMPLEADOS': {
      const depId = Number(binds.depId);
      const empIds = new Set(JSON.parse(binds.empJson || '[]').map((n) => Number(n)));
      dbState.employees.forEach((e) => {
        if (empIds.has(Number(e.COD_EMPLEADO))) {
          e.COD_DEPARTAMENTO = depId;
        } else if (Number(e.COD_DEPARTAMENTO) === depId) {
          e.COD_DEPARTAMENTO = null;
        }
      });
      return { outBinds: {} };
    }

    case 'JRGY_PRO_EMPLEADO_LISTAR': {
      const empRows = dbState.employees.map((e) => {
        const u = dbState.users.find((us) => Number(us.COD_USUARIO) === Number(e.COD_USUARIO));
        const dep = dbState.departments.find((d) => Number(d.COD_DEPARTAMENTO) === Number(e.COD_DEPARTAMENTO));
        const est = dbState.estadosLaborales.find((el) => Number(el.COD_ESTADO_LABORAL) === Number(e.COD_ESTADO_LABORAL));
        const incompleto = !e.CARGO || e.SUELDO_BASE === null || !e.COD_DEPARTAMENTO || !e.COD_ESTADO_LABORAL ? 1 : 0;
        return {
          COD_EMPLEADO: e.COD_EMPLEADO,
          COD_USUARIO: e.COD_USUARIO,
          NOMBRE_COMPLETO: u ? `${u.NOMBRE_USUARIO} ${u.APELLIDO1_USUARIO || ''} ${u.APELLIDO2_USUARIO || ''}`.replace(/\s+/g, ' ').trim() : '',
          EMAIL: u ? u.EMAIL_USUARIO : null,
          COD_DEPARTAMENTO: e.COD_DEPARTAMENTO,
          DEPARTAMENTO: dep ? dep.NOMBRE : 'N/D',
          CARGO: e.CARGO,
          SUELDO_BASE: e.SUELDO_BASE,
          FECHA_CONTRATACION: e.FECHA_CONTRATACION,
          COD_ESTADO_LABORAL: e.COD_ESTADO_LABORAL,
          ESTADO_LABORAL: est ? est.ESTADO_LABORAL : null,
          INCOMPLETO: incompleto
        };
      });
      // Also include users with EMPLOYEE role without an employee record
      const empUserIds = new Set(dbState.employees.map((e) => Number(e.COD_USUARIO)));
      const empRoleUsers = dbState.users
        .filter((u) => !empUserIds.has(Number(u.COD_USUARIO)) && getUserRoles(u.COD_USUARIO).includes('EMPLOYEE'))
        .map((u) => ({
          COD_EMPLEADO: null,
          COD_USUARIO: u.COD_USUARIO,
          NOMBRE_COMPLETO: `${u.NOMBRE_USUARIO} ${u.APELLIDO1_USUARIO || ''} ${u.APELLIDO2_USUARIO || ''}`.replace(/\s+/g, ' ').trim(),
          EMAIL: u.EMAIL_USUARIO,
          COD_DEPARTAMENTO: null,
          DEPARTAMENTO: 'NONE',
          CARGO: null,
          SUELDO_BASE: null,
          FECHA_CONTRATACION: null,
          COD_ESTADO_LABORAL: null,
          ESTADO_LABORAL: null,
          INCOMPLETO: 1
        }));
      return { outBinds: { cur: makeCursor([...empRows, ...empRoleUsers]) } };
    }

    case 'JRGY_PRO_EMPLEADO_CREAR': {
      const estObj = dbState.estadosLaborales.find((el) => el.ESTADO_LABORAL.toUpperCase() === String(binds.estado || 'ACTIVO').toUpperCase());
      if (!estObj) throw makeError('Estado laboral no encontrado', 20052);
      dbState.seq.emp += 1;
      const newEmp = {
        COD_EMPLEADO: dbState.seq.emp,
        COD_USUARIO: Number(binds.uid),
        COD_DEPARTAMENTO: binds.depId ? Number(binds.depId) : null,
        CARGO: binds.cargo,
        SUELDO_BASE: binds.sueldo !== undefined && binds.sueldo !== null ? Number(binds.sueldo) : null,
        FECHA_CONTRATACION: binds.fecha || new Date(),
        COD_ESTADO_LABORAL: estObj.COD_ESTADO_LABORAL
      };
      dbState.employees.push(newEmp);
      return { outBinds: { id: [newEmp.COD_EMPLEADO] } };
    }

    case 'JRGY_PRO_EMPLEADO_ACTUALIZAR': {
      const id = Number(binds.id);
      const emp = dbState.employees.find((e) => Number(e.COD_EMPLEADO) === id);
      if (!emp) throw makeError('Empleado no encontrado', 20103);
      const estObj = dbState.estadosLaborales.find((el) => el.ESTADO_LABORAL.toUpperCase() === String(binds.estado || 'ACTIVO').toUpperCase());
      if (!estObj) throw makeError('Estado laboral no encontrado', 20052);
      emp.CARGO = binds.cargo;
      emp.SUELDO_BASE = binds.sueldo !== undefined && binds.sueldo !== null ? Number(binds.sueldo) : null;
      emp.FECHA_CONTRATACION = binds.fecha || emp.FECHA_CONTRATACION;
      emp.COD_DEPARTAMENTO = binds.depId ? Number(binds.depId) : null;
      emp.COD_ESTADO_LABORAL = estObj.COD_ESTADO_LABORAL;
      return { outBinds: {} };
    }

    case 'JRGY_PRO_EMPLEADO_BORRAR': {
      const id = Number(binds.id);
      const idx = dbState.employees.findIndex((e) => Number(e.COD_EMPLEADO) === id);
      if (idx === -1) throw makeError('Empleado no encontrado', 20103);
      dbState.employees.splice(idx, 1);
      dbState.employeeSkills = dbState.employeeSkills.filter((h) => Number(h.COD_EMPLEADO) !== id);
      return { outBinds: {} };
    }

    case 'JRGY_PRO_EMP_HAB_REEMPLAZAR': {
      const id = Number(binds.id);
      const habilidades = JSON.parse(binds.json || '[]');
      dbState.employeeSkills = dbState.employeeSkills.filter((h) => Number(h.COD_EMPLEADO) !== id);
      habilidades.forEach((h) => {
        if (typeof h === 'string') {
          dbState.employeeSkills.push({ COD_EMPLEADO: id, CATEGORIA: h.toUpperCase(), TIPO: 'SERVICIO' });
        } else if (h && (h.categoria || h.tipo)) {
          dbState.employeeSkills.push({
            COD_EMPLEADO: id,
            CATEGORIA: String(h.categoria || h.tipo).toUpperCase(),
            TIPO: String(h.tipo || 'SERVICIO').toUpperCase()
          });
        }
      });
      return { outBinds: {} };
    }

    case 'JRGY_PRO_EXPERIENCIA_LISTAR': {
      const exps = dbState.services.slice(0, 4).map((s) => ({
        ID: s.COD_SERVICIO,
        NOMBRE: s.NOMBRE,
        DESCRIPCION: s.DESCRIPCION,
        PRECIO: s.PRECIO,
        TAG: dbState.serviceTypes.find((t) => t.COD_TIPO_SERVICIO === s.COD_TIPO_SERVICIO)?.NOMBRE || 'EXPERIENCIA',
        ESTADO: s.ESTADO
      }));
      return { outBinds: { cursor: makeCursor(exps) } };
    }

    case 'JRGY_PRO_RESERVA_LISTAR': {
      const userId = Number(binds.userId);
      const isAdmin = Number(binds.isAdmin) === 1;
      const list = dbState.reservations
        .filter((r) => isAdmin || Number(r.COD_USUARIO) === userId)
        .sort((a, b) => b.COD_RESERVA - a.COD_RESERVA)
        .map(formatReservationRow);
      return { outBinds: { cursor: makeCursor(list) } };
    }

    case 'JRGY_PRO_RESERVA_CREAR': {
      const userId = Number(binds.userId);
      const habId = Number(binds.habId);
      const fi = new Date(binds.fi);
      const ff = new Date(binds.ff);
      const huespedes = Number(binds.huespedes || 1);

      if (ff < fi) throw makeError('La fecha fin debe ser mayor o igual a la de inicio', 20060);
      const room = dbState.rooms.find((r) => Number(r.COD_HABITACION) === habId);
      if (!room) throw makeError('Habitación no encontrada', 20091);
      if (huespedes > room.CAPACIDAD) throw makeError('La habitación no soporta esa cantidad de huéspedes', 20090);

      const overlapping = dbState.reservations.some((r) => {
        if (Number(r.COD_HABITACION) !== habId) return false;
        const st = dbState.reservationStatuses.find((e) => e.COD_ESTADO_RESERVA === r.COD_ESTADO_RESERVA)?.ESTADO_RESERVA;
        if (st === 'CANCELADA' || st === 'FINALIZADA') return false;
        const rStart = new Date(r.FECHA_INICIO);
        const rEnd = new Date(r.FECHA_FIN);
        return fi < rEnd && ff > rStart;
      });
      if (overlapping) throw makeError('La habitación ya está reservada en ese rango de fechas', 20061);

      const nights = Math.max(1, Math.round((ff - fi) / (1000 * 60 * 60 * 24)));
      const totalHab = nights * Number(room.PRECIO_BASE || 0);

      dbState.seq.res += 1;
      const newRes = {
        COD_RESERVA: dbState.seq.res,
        COD_USUARIO: userId,
        COD_HABITACION: habId,
        FECHA_INICIO: fi,
        FECHA_FIN: ff,
        HUESPEDES: huespedes,
        TOTAL_HABITACION: totalHab,
        TOTAL_SERVICIOS: 0,
        TOTAL: totalHab,
        COD_ESTADO_RESERVA: 1,
        UPDATED_AT: new Date()
      };
      dbState.reservations.push(newRes);
      return { outBinds: { id: [newRes.COD_RESERVA] } };
    }

    case 'JRGY_PRO_RESERVA_CANCELAR': {
      const resId = Number(binds.resId);
      const res = dbState.reservations.find((r) => Number(r.COD_RESERVA) === resId);
      if (!res) throw makeError('Reserva no encontrada', 20020);
      const est = String(
        dbState.reservationStatuses.find((e) => e.COD_ESTADO_RESERVA === res.COD_ESTADO_RESERVA)?.ESTADO_RESERVA || ''
      )
        .trim()
        .toUpperCase();
      if (!['CREADA', 'CONFIRMADA'].includes(est)) {
        throw makeError('Solo puedes cancelar reservas en estado CREADA', 20072);
      }
      res.COD_ESTADO_RESERVA = 6;
      res.UPDATED_AT = new Date();
      dbState.seq.evento += 1;
      dbState.reservationEvents.push({
        COD_EVENTO_RESERVA: dbState.seq.evento,
        COD_RESERVA: resId,
        TIPO_EVENTO: 'CANCELADA',
        FECHA_EVENTO: new Date(),
        NOTAS: 'Reserva cancelada por el cliente',
        CREATED_BY: binds.userId,
        CREATED_AT: new Date()
      });
      return { outBinds: {} };
    }

    case 'JRGY_PRO_RESERVA_SOLICITAR_CHECKOUT': {
      const resId = Number(binds.resId);
      const res = dbState.reservations.find((r) => Number(r.COD_RESERVA) === resId);
      if (!res) throw makeError('Reserva no encontrada', 20020);
      const est = String(
        dbState.reservationStatuses.find((e) => e.COD_ESTADO_RESERVA === res.COD_ESTADO_RESERVA)?.ESTADO_RESERVA || ''
      )
        .trim()
        .toUpperCase()
        .replace(/\s+/g, '_');
      if (est === 'CHECKOUT_SOLICITADO') throw makeError('El check-out ya fue solicitado', 20024);
      if (!['EN_PROCESO', 'CONFIRMADA'].includes(est)) throw makeError('La reserva no permite solicitar check-out', 20023);
      res.COD_ESTADO_RESERVA = 4;
      res.UPDATED_AT = new Date();
      dbState.seq.evento += 1;
      dbState.reservationEvents.push({
        COD_EVENTO_RESERVA: dbState.seq.evento,
        COD_RESERVA: resId,
        TIPO_EVENTO: 'CHECKOUT_SOLICITADO',
        FECHA_EVENTO: new Date(),
        NOTAS: 'Solicitud de check-out enviada por el cliente',
        CREATED_BY: binds.userId,
        CREATED_AT: new Date()
      });
      return { outBinds: {} };
    }

    case 'JRGY_PRO_RESERVA_CHECKIN': {
      const resId = Number(binds.resId);
      const res = dbState.reservations.find((r) => Number(r.COD_RESERVA) === resId);
      if (!res) throw makeError('Reserva no encontrada', 20020);
      res.COD_ESTADO_RESERVA = 3; // EN_PROCESO
      res.UPDATED_AT = new Date();
      const room = dbState.rooms.find((rm) => Number(rm.COD_HABITACION) === Number(res.COD_HABITACION));
      if (room) {
        room.COD_ESTADO_HABITACION = 2; // OCUPADA
        room.COD_USUARIO_OCUPANTE = res.COD_USUARIO;
      }
      dbState.seq.evento += 1;
      dbState.reservationEvents.push({
        COD_EVENTO_RESERVA: dbState.seq.evento,
        COD_RESERVA: resId,
        TIPO_EVENTO: 'CHECK_IN',
        FECHA_EVENTO: new Date(),
        NOTAS: 'Check-in registrado',
        CREATED_BY: binds.userId,
        CREATED_AT: new Date()
      });
      return { outBinds: {} };
    }

    case 'JRGY_PRO_RESERVA_CHECKOUT': {
      const resId = Number(binds.resId);
      const res = dbState.reservations.find((r) => Number(r.COD_RESERVA) === resId);
      if (!res) throw makeError('Reserva no encontrada', 20020);
      res.COD_ESTADO_RESERVA = 5; // FINALIZADA
      res.UPDATED_AT = new Date();
      const room = dbState.rooms.find((rm) => Number(rm.COD_HABITACION) === Number(res.COD_HABITACION));
      if (room) {
        room.COD_ESTADO_HABITACION = 1; // LIBRE
        room.COD_USUARIO_OCUPANTE = null;
      }
      dbState.seq.evento += 1;
      dbState.reservationEvents.push({
        COD_EVENTO_RESERVA: dbState.seq.evento,
        COD_RESERVA: resId,
        TIPO_EVENTO: 'CHECK_OUT',
        FECHA_EVENTO: new Date(),
        NOTAS: 'Check-out finalizado',
        CREATED_BY: binds.userId,
        CREATED_AT: new Date()
      });
      return { outBinds: {} };
    }

    case 'JRGY_PRO_RESERVA_SERVICIO_LISTAR': {
      const resId = Number(binds.id);
      const rows = dbState.reservationServices
        .filter((rs) => Number(rs.COD_RESERVA) === resId)
        .map((rs) => {
          const s = dbState.services.find((sv) => Number(sv.COD_SERVICIO) === Number(rs.COD_SERVICIO));
          const ts = s ? dbState.serviceTypes.find((t) => t.COD_TIPO_SERVICIO === s.COD_TIPO_SERVICIO) : null;
          return {
            ...rs,
            NOMBRE: s ? s.NOMBRE : null,
            TIPO: ts ? ts.NOMBRE : null
          };
        });
      return { outBinds: { cursor: makeCursor(rows) } };
    }

    case 'JRGY_PRO_RESERVA_SERVICIO_ADD': {
      const resId = Number(binds.resId);
      const servId = Number(binds.servId);
      const svc = dbState.services.find((s) => Number(s.COD_SERVICIO) === servId);
      if (!svc) throw makeError('Reserva o servicio no encontrado', 20088);
      if (String(svc.ESTADO || '').toLowerCase() !== 'activo') throw makeError('Servicio inactivo', 20084);
      const cantidad = Number(binds.cantidad || 1);
      const precioUnit = Number(svc.PRECIO || 0);
      dbState.seq.resServ += 1;
      const item = {
        COD_RESERVA_SERVICIO: dbState.seq.resServ,
        COD_RESERVA: resId,
        COD_SERVICIO: servId,
        FECHA_SERVICIO: binds.fserv,
        HORA: Number(binds.hora),
        CANTIDAD: cantidad,
        PRECIO_UNIT: precioUnit,
        TOTAL: precioUnit * cantidad,
        NOTA: binds.nota || null,
        ESTADO: 'pendiente',
        CREATED_AT: new Date(),
        UPDATED_AT: new Date()
      };
      dbState.reservationServices.push(item);
      recalcReservationTotals(resId);
      return { outBinds: { id: [item.COD_RESERVA_SERVICIO] } };
    }

    case 'JRGY_PRO_RESERVA_SERVICIO_UPD': {
      const itemId = Number(binds.itemId);
      const resId = Number(binds.resId);
      const item = dbState.reservationServices.find((rs) => Number(rs.COD_RESERVA_SERVICIO) === itemId && Number(rs.COD_RESERVA) === resId);
      if (!item) throw makeError('Servicio de reserva no encontrado', 20089);
      item.FECHA_SERVICIO = binds.fserv || item.FECHA_SERVICIO;
      item.HORA = binds.hora ?? item.HORA;
      item.CANTIDAD = Number(binds.cantidad || item.CANTIDAD);
      item.TOTAL = Number(item.PRECIO_UNIT || 0) * item.CANTIDAD;
      item.NOTA = binds.nota ?? item.NOTA;
      if (binds.estado) item.ESTADO = binds.estado;
      item.UPDATED_AT = new Date();
      recalcReservationTotals(resId);
      return { outBinds: {} };
    }

    case 'JRGY_PRO_RESERVA_SERVICIO_CANCELAR': {
      const itemId = Number(binds.itemId);
      const resId = Number(binds.resId);
      const item = dbState.reservationServices.find((rs) => Number(rs.COD_RESERVA_SERVICIO) === itemId && Number(rs.COD_RESERVA) === resId);
      if (!item) throw makeError('Servicio de reserva no encontrado', 20089);
      item.ESTADO = 'cancelado';
      item.UPDATED_AT = new Date();
      recalcReservationTotals(resId);
      return { outBinds: {} };
    }

    case 'JRGY_PRO_CONTACTO_CREAR': {
      dbState.seq.contacto += 1;
      const newContact = {
        COD_CONTACTO: dbState.seq.contacto,
        COD_USUARIO: binds.userId ? Number(binds.userId) : null,
        NOMBRE: binds.nombre,
        EMAIL: binds.email,
        TELEFONO: binds.tel || null,
        TIPO: String(binds.tipo || 'CONSULTA').toUpperCase(),
        ASUNTO: binds.asunto || null,
        MENSAJE: binds.mensaje,
        CANAL_RESPUESTA: binds.canal || 'EMAIL',
        PRIORIDAD: 'MEDIA',
        FECHA_CREACION: new Date(),
        FECHA_RESPUESTA: null,
        COD_EMPLEADO_ASIGNADO: null,
        ESTADO: 'RECIBIDO'
      };
      dbState.contacts.push(newContact);
      return { outBinds: { id: [newContact.COD_CONTACTO] } };
    }

    case 'JRGY_PRO_CONTACTO_LISTAR': {
      const esAdmin = Number(binds.esAdmin) === 1;
      const empleadoId = binds.empleadoId ? Number(binds.empleadoId) : null;
      const userId = binds.userId ? Number(binds.userId) : null;
      const estado = binds.estado ? String(binds.estado).toUpperCase() : null;
      const tipo = binds.tipo ? String(binds.tipo).toUpperCase() : null;
      const busqueda = binds.busqueda ? String(binds.busqueda).toLowerCase() : null;

      const rows = dbState.contacts
        .filter((c) => {
          if (!esAdmin) {
            if (empleadoId && Number(c.COD_EMPLEADO_ASIGNADO) !== empleadoId && c.COD_EMPLEADO_ASIGNADO !== null) {
              return false;
            }
            if (userId && Number(c.COD_USUARIO) !== userId) return false;
          }
          if (estado && String(c.ESTADO || '').toUpperCase() !== estado) return false;
          if (tipo && String(c.TIPO || '').toUpperCase() !== tipo) return false;
          if (busqueda) {
            const text = `${c.NOMBRE} ${c.EMAIL} ${c.ASUNTO || ''} ${c.MENSAJE}`.toLowerCase();
            if (!text.includes(busqueda)) return false;
          }
          return true;
        })
        .map((c) => {
          const u = c.COD_USUARIO ? dbState.users.find((us) => Number(us.COD_USUARIO) === Number(c.COD_USUARIO)) : null;
          const emp = c.COD_EMPLEADO_ASIGNADO ? dbState.employees.find((e) => Number(e.COD_EMPLEADO) === Number(c.COD_EMPLEADO_ASIGNADO)) : null;
          const empUser = emp ? dbState.users.find((us) => Number(us.COD_USUARIO) === Number(emp.COD_USUARIO)) : null;
          const resps = dbState.contactResponses.filter((r) => Number(r.COD_CONTACTO) === Number(c.COD_CONTACTO)).length;
          return {
            ...c,
            NOMBRE_USUARIO: u ? `${u.NOMBRE_USUARIO} ${u.APELLIDO1_USUARIO}`.trim() : null,
            EMPLEADO_ASIGNADO: empUser ? `${empUser.NOMBRE_USUARIO} ${empUser.APELLIDO1_USUARIO}`.trim() : null,
            RESPUESTAS: resps
          };
        });
      return { outBinds: { cur: makeCursor(rows) } };
    }

    case 'JRGY_PRO_CONTACTO_OBTENER': {
      const id = Number(binds.id);
      const c = dbState.contacts.find((ct) => Number(ct.COD_CONTACTO) === id);
      if (!c) return { outBinds: { curContact: makeCursor([]), curResp: makeCursor([]) } };
      const u = c.COD_USUARIO ? dbState.users.find((us) => Number(us.COD_USUARIO) === Number(c.COD_USUARIO)) : null;
      const emp = c.COD_EMPLEADO_ASIGNADO ? dbState.employees.find((e) => Number(e.COD_EMPLEADO) === Number(c.COD_EMPLEADO_ASIGNADO)) : null;
      const empUser = emp ? dbState.users.find((us) => Number(us.COD_USUARIO) === Number(emp.COD_USUARIO)) : null;
      const resps = dbState.contactResponses
        .filter((r) => Number(r.COD_CONTACTO) === id)
        .map((r) => {
          const re = dbState.employees.find((e) => Number(e.COD_EMPLEADO) === Number(r.COD_EMPLEADO));
          const reu = re ? dbState.users.find((us) => Number(us.COD_USUARIO) === Number(re.COD_USUARIO)) : null;
          return {
            ...r,
            EMPLEADO_NOMBRE: reu ? `${reu.NOMBRE_USUARIO} ${reu.APELLIDO1_USUARIO}`.trim() : null
          };
        });
      return {
        outBinds: {
          curContact: makeCursor([
            {
              ...c,
              NOMBRE_USUARIO: u ? `${u.NOMBRE_USUARIO} ${u.APELLIDO1_USUARIO}`.trim() : null,
              EMPLEADO_ASIGNADO: empUser ? `${empUser.NOMBRE_USUARIO} ${empUser.APELLIDO1_USUARIO}`.trim() : null,
              RESPUESTAS: resps.length
            }
          ]),
          curResp: makeCursor(resps)
        }
      };
    }

    case 'JRGY_PRO_CONTACTO_ASIGNAR': {
      const id = Number(binds.id);
      const c = dbState.contacts.find((ct) => Number(ct.COD_CONTACTO) === id);
      if (!c) throw makeError('Contacto no encontrado', 20220);
      c.COD_EMPLEADO_ASIGNADO = Number(binds.empleadoId);
      c.ESTADO = 'EN_PROCESO';
      return { outBinds: {} };
    }

    case 'JRGY_PRO_CONTACTO_CAMBIAR_ESTADO': {
      const id = Number(binds.id);
      const c = dbState.contacts.find((ct) => Number(ct.COD_CONTACTO) === id);
      if (!c) throw makeError('Contacto no encontrado', 20220);
      c.ESTADO = String(binds.estado || '').toUpperCase();
      if (c.ESTADO === 'RESPONDIDO') c.FECHA_RESPUESTA = new Date();
      return { outBinds: {} };
    }

    case 'JRGY_PRO_CONTACTO_RESPONDER': {
      const id = Number(binds.id);
      const c = dbState.contacts.find((ct) => Number(ct.COD_CONTACTO) === id);
      if (!c) throw makeError('Contacto no encontrado', 20220);
      dbState.seq.resp += 1;
      dbState.contactResponses.push({
        COD_RESPUESTA: dbState.seq.resp,
        COD_CONTACTO: id,
        COD_EMPLEADO: Number(binds.empleadoId),
        MENSAJE: binds.mensaje,
        CANAL_ENVIADO: binds.canal || 'EMAIL',
        FECHA_RESPUESTA: new Date(),
        ES_PUBLICA: binds.publica || 'Y'
      });
      c.ESTADO = 'RESPONDIDO';
      c.FECHA_RESPUESTA = new Date();
      return { outBinds: {} };
    }

    case 'JRGY_PRO_REPORTE_INGRESOS_RESERVAS': {
      const desde = parseDate(binds.desde);
      const hasta = parseDate(binds.hasta);
      const rows = dbState.reservations
        .filter((r) => {
          const st = dbState.reservationStatuses.find((e) => e.COD_ESTADO_RESERVA === r.COD_ESTADO_RESERVA)?.ESTADO_RESERVA;
          return st !== 'CANCELADA' && inDateRange(r.FECHA_INICIO, desde, hasta);
        })
        .map((r) => ({
          FECHA: r.FECHA_INICIO,
          COD_RESERVA: r.COD_RESERVA,
          TOTAL: r.TOTAL_HABITACION
        }));
      return { outBinds: { cur: makeCursor(rows) } };
    }

    case 'JRGY_PRO_REPORTE_INGRESOS_VENTAS': {
      const desde = parseDate(binds.desde);
      const hasta = parseDate(binds.hasta);
      const rows = dbState.reservationServices
        .filter((rs) => String(rs.ESTADO || '').toLowerCase() !== 'cancelado' && inDateRange(rs.FECHA_SERVICIO, desde, hasta))
        .map((rs) => ({
          FECHA: rs.FECHA_SERVICIO,
          COD_RESERVA_SERVICIO: rs.COD_RESERVA_SERVICIO,
          TOTAL: rs.TOTAL
        }));
      return { outBinds: { cur: makeCursor(rows) } };
    }

    case 'JRGY_PRO_REPORTE_EGRESOS_COMPRAS': {
      const desde = parseDate(binds.desde);
      const hasta = parseDate(binds.hasta);
      const rows = dbState.purchases
        .filter((p) => inDateRange(p.FECHA_PEDIDO, desde, hasta))
        .map((p) => ({
          FECHA: p.FECHA_PEDIDO,
          COD_PEDIDO: p.COD_PEDIDO,
          TOTAL: p.VALOR_TOTAL
        }));
      return { outBinds: { cur: makeCursor(rows) } };
    }

    case 'JRGY_PRO_REPORTE_BALANCE': {
      const desde = parseDate(binds.desde);
      const hasta = parseDate(binds.hasta);
      const ingresosReservas = dbState.reservations
        .filter((r) => {
          const st = dbState.reservationStatuses.find((e) => e.COD_ESTADO_RESERVA === r.COD_ESTADO_RESERVA)?.ESTADO_RESERVA;
          return st !== 'CANCELADA' && inDateRange(r.FECHA_INICIO, desde, hasta);
        })
        .reduce((acc, r) => acc + Number(r.TOTAL_HABITACION || 0), 0);
      const ingresosVentas = dbState.reservationServices
        .filter((rs) => String(rs.ESTADO || '').toLowerCase() !== 'cancelado' && inDateRange(rs.FECHA_SERVICIO, desde, hasta))
        .reduce((acc, rs) => acc + Number(rs.TOTAL || 0), 0);
      const egresosCompras = dbState.purchases
        .filter((p) => inDateRange(p.FECHA_PEDIDO, desde, hasta))
        .reduce((acc, p) => acc + Number(p.VALOR_TOTAL || 0), 0);
      return {
        outBinds: {
          cur: makeCursor([
            {
              INGRESOS_RESERVAS: ingresosReservas,
              INGRESOS_VENTAS: ingresosVentas,
              EGRESOS_COMPRAS: egresosCompras,
              UTILIDAD: ingresosReservas + ingresosVentas - egresosCompras
            }
          ])
        }
      };
    }

    case 'JRGY_PRO_TOKEN_CREAR': {
      dbState.seq.token += 1;
      dbState.tokens.push({
        id: dbState.seq.token,
        user_id: Number(binds.userId),
        token: binds.token,
        expires_at: binds.expiresAt instanceof Date ? binds.expiresAt.toISOString() : String(binds.expiresAt)
      });
      return { outBinds: {} };
    }

    case 'JRGY_PRO_TOKEN_REVOCAR': {
      if (binds.token && dbState.revokedTokens) dbState.revokedTokens.add(binds.token);
      dbState.tokens = dbState.tokens.filter((t) => t.token !== binds.token);
      return { outBinds: {} };
    }

    case 'JRGY_PRO_TOKEN_REVOCAR_USUARIO': {
      if (binds.userId && dbState.revokedUserBefore) {
        dbState.revokedUserBefore.set(Number(binds.userId), Date.now());
      }
      dbState.tokens = dbState.tokens.filter((t) => Number(t.user_id) !== Number(binds.userId));
      return { outBinds: {} };
    }

    case 'JRGY_PRO_TOKEN_VALIDAR': {
      let tok = dbState.tokens.find((t) => t.token === binds.token);
      if (!tok) {
        const verified = verifySignedToken(binds.token);
        if (!verified) return { outBinds: { cur: makeCursor([]) } };
        tok = {
          user_id: verified.uid,
          token: binds.token,
          expires_at: new Date(verified.expMs).toISOString()
        };
      }
      const u = dbState.users.find((us) => Number(us.COD_USUARIO) === Number(tok.user_id));
      if (!u) return { outBinds: { cur: makeCursor([]) } };
      return {
        outBinds: {
          cur: makeCursor([
            {
              COD_USUARIO: u.COD_USUARIO,
              NOMBRE_USUARIO: u.NOMBRE_USUARIO,
              APELLIDO1_USUARIO: u.APELLIDO1_USUARIO,
              APELLIDO2_USUARIO: u.APELLIDO2_USUARIO,
              EMAIL_USUARIO: u.EMAIL_USUARIO,
              TELEFONO_USUARIO: u.TELEFONO_USUARIO,
              EXPIRES_AT: tok.expires_at
            }
          ])
        }
      };
    }

    case 'JRGY_PRO_ROLES_ASEGURAR': {
      const roles = JSON.parse(binds.rolesJson || '[]');
      roles.forEach((raw) => {
        const name = String(raw || '').trim().toUpperCase();
        if (name && !dbState.roles.some((r) => r.NOMBRE_ROL.toUpperCase() === name)) {
          dbState.seq.rol += 1;
          dbState.roles.push({ COD_ROL: dbState.seq.rol, NOMBRE_ROL: name });
        }
      });
      return { outBinds: {} };
    }

    case 'JRGY_PRO_REGION_LISTAR': {
      const rows = [...dbState.regions]
        .sort((a, b) => a.REGION.localeCompare(b.REGION))
        .map((r) => ({ ID: r.COD_REGION, NOMBRE: r.REGION }));
      return { outBinds: { cur: makeCursor(rows) } };
    }

    case 'JRGY_PRO_CIUDAD_LISTAR': {
      const regionId = Number(binds.regionId);
      const rows = dbState.cities
        .filter((c) => Number(c.COD_REGION) === regionId)
        .sort((a, b) => a.CIUDAD.localeCompare(b.CIUDAD))
        .map((c) => ({ ID: c.COD_CIUDAD, NOMBRE: c.CIUDAD, REGION_ID: c.COD_REGION }));
      return { outBinds: { cur: makeCursor(rows) } };
    }

    case 'JRGY_PRO_EMP_TIPOS_PERMITIDOS': {
      const emp = dbState.employees.find((e) => Number(e.COD_USUARIO) === Number(binds.uid));
      if (!emp) return { outBinds: { cur: makeCursor([]) } };
      const seen = new Set();
      const rows = [];
      dbState.employeeSkills
        .filter((sk) => Number(sk.COD_EMPLEADO) === Number(emp.COD_EMPLEADO))
        .forEach((sk) => {
          const tipo = String(sk.CATEGORIA || sk.TIPO || '').trim().toUpperCase();
          if (tipo && !seen.has(tipo)) {
            seen.add(tipo);
            rows.push({ TIPO: tipo });
          }
        });
      return { outBinds: { cur: makeCursor(rows) } };
    }

    case 'JRGY_PRO_TIPO_SERVPROD_RESOLVER': {
      const trimmed = String(binds.raw ?? '').trim();
      if (!trimmed) {
        return { outBinds: { id: [null], nombre: [null] } };
      }
      if (/^\d+(\.\d+)?$/.test(trimmed)) {
        const vNum = Number(trimmed);
        const found = dbState.serviceTypes.find((t) => Number(t.COD_TIPO_SERVICIO) === vNum);
        return {
          outBinds: {
            id: [found ? found.COD_TIPO_SERVICIO : null],
            nombre: [found ? found.NOMBRE.toUpperCase() : null]
          }
        };
      }
      const upperName = trimmed.toUpperCase();
      let found = dbState.serviceTypes.find((t) => t.NOMBRE.toUpperCase() === upperName);
      if (!found) {
        dbState.seq.tipoServ += 1;
        found = { COD_TIPO_SERVICIO: dbState.seq.tipoServ, NOMBRE: upperName };
        dbState.serviceTypes.push(found);
      }
      return { outBinds: { id: [found.COD_TIPO_SERVICIO], nombre: [upperName] } };
    }

    case 'JRGY_PRO_HAB_TRANSFERIR': {
      const habId = Number(binds.habId);
      const newUserId = Number(binds.newUserId);
      if (!dbState.users.some((u) => Number(u.COD_USUARIO) === newUserId)) {
        throw makeError('Usuario no existe', 20094);
      }
      const latestRes = dbState.reservations
        .filter((r) => Number(r.COD_HABITACION) === habId)
        .sort((a, b) => new Date(b.FECHA_INICIO) - new Date(a.FECHA_INICIO) || b.COD_RESERVA - a.COD_RESERVA)[0];
      if (!latestRes) {
        throw makeError('No hay reservas para esta habitación', 20020);
      }
      const room = dbState.rooms.find((h) => Number(h.COD_HABITACION) === habId);
      if (!room) throw makeError('Habitación no encontrada', 20103);
      const estOcupada = dbState.roomStatuses.find((e) => e.ESTADO_HABITACION.toUpperCase() === 'OCUPADA');
      if (!estOcupada) throw makeError('Estado OCUPADA no configurado', 20102);

      latestRes.COD_USUARIO = newUserId;
      latestRes.UPDATED_AT = new Date();
      room.COD_USUARIO_OCUPANTE = newUserId;
      room.COD_ESTADO_HABITACION = estOcupada.COD_ESTADO_HABITACION;
      return { outBinds: {} };
    }

    case 'JRGY_PRO_HAB_DESPEJAR': {
      const habId = Number(binds.habId);
      const room = dbState.rooms.find((h) => Number(h.COD_HABITACION) === habId);
      if (!room) throw makeError('Habitación no encontrada', 20103);

      const latestRes = dbState.reservations
        .filter((r) => Number(r.COD_HABITACION) === habId)
        .sort((a, b) => new Date(b.FECHA_INICIO) - new Date(a.FECHA_INICIO) || b.COD_RESERVA - a.COD_RESERVA)[0];
      if (latestRes) {
        const estFin = dbState.reservationStatuses.find(
          (e) => e.ESTADO_RESERVA.toUpperCase().replace(/_/g, ' ') === 'FINALIZADA'
        );
        if (!estFin) throw makeError('Estado FINALIZADA no configurado', 20102);
        latestRes.COD_ESTADO_RESERVA = estFin.COD_ESTADO_RESERVA;
        latestRes.UPDATED_AT = new Date();
      }
      const estLibre = dbState.roomStatuses.find((e) => e.ESTADO_HABITACION.toUpperCase() === 'LIBRE');
      if (!estLibre) throw makeError('Estado LIBRE no configurado', 20102);
      room.COD_ESTADO_HABITACION = estLibre.COD_ESTADO_HABITACION;
      room.COD_USUARIO_OCUPANTE = null;
      return { outBinds: {} };
    }

    default:
      throw new Error(`Mock Oracle: procedimiento no implementado: ${procName}`);
  }
}

function executeSql(sql, binds = {}) {
  const s = sql.replace(/\s+/g, ' ').trim();
  const upper = s.toUpperCase();

  // Health / metadata
  if (upper.includes('FROM DUAL') && upper.includes('SYSTIMESTAMP')) {
    return { rows: [{ NOW: new Date() }] };
  }
  if (upper.includes('FROM USER_TABLES')) {
    return { rows: [{ COUNT: 1 }] };
  }
  if (upper.startsWith('CREATE TABLE TOKENS')) {
    return { rowsAffected: 0 };
  }

  // Tokens
  if (upper.startsWith('INSERT INTO TOKENS')) {
    dbState.seq.token += 1;
    dbState.tokens.push({
      id: dbState.seq.token,
      user_id: Number(binds.userId),
      token: binds.token,
      expires_at: binds.expiresAt instanceof Date ? binds.expiresAt.toISOString() : String(binds.expiresAt)
    });
    return { rowsAffected: 1 };
  }
  if (upper.startsWith('DELETE FROM TOKENS WHERE TOKEN =')) {
    const before = dbState.tokens.length;
    if (binds.token && dbState.revokedTokens) dbState.revokedTokens.add(binds.token);
    dbState.tokens = dbState.tokens.filter((t) => t.token !== binds.token);
    return { rowsAffected: before - dbState.tokens.length };
  }
  if (upper.startsWith('DELETE FROM TOKENS WHERE USER_ID =')) {
    const before = dbState.tokens.length;
    if (binds.userId && dbState.revokedUserBefore) dbState.revokedUserBefore.set(Number(binds.userId), Date.now());
    dbState.tokens = dbState.tokens.filter((t) => Number(t.user_id) !== Number(binds.userId));
    return { rowsAffected: before - dbState.tokens.length };
  }
  if (upper.includes('FROM TOKENS T INNER JOIN JRGY_USUARIO U')) {
    let tok = dbState.tokens.find((t) => t.token === binds.token);
    if (!tok) {
      const verified = verifySignedToken(binds.token);
      if (!verified) return { rows: [] };
      tok = {
        user_id: verified.uid,
        token: binds.token,
        expires_at: new Date(verified.expMs).toISOString()
      };
    }
    const u = dbState.users.find((us) => Number(us.COD_USUARIO) === Number(tok.user_id));
    if (!u) return { rows: [] };
    return {
      rows: [
        {
          COD_USUARIO: u.COD_USUARIO,
          NOMBRE_USUARIO: u.NOMBRE_USUARIO,
          APELLIDO1_USUARIO: u.APELLIDO1_USUARIO,
          APELLIDO2_USUARIO: u.APELLIDO2_USUARIO,
          EMAIL_USUARIO: u.EMAIL_USUARIO,
          TELEFONO_USUARIO: u.TELEFONO_USUARIO,
          EXPIRES_AT: tok.expires_at
        }
      ]
    };
  }

  // Roles & User Roles
  if (upper.includes('FROM JRGY_USUARIO_ROL UR INNER JOIN JRGY_ROL R')) {
    const ids = new Set(Object.values(binds).map(Number));
    const roleMap = new Map(dbState.roles.map((r) => [r.COD_ROL, r.NOMBRE_ROL]));
    const rows = dbState.userRoles
      .filter((ur) => ids.has(Number(ur.COD_USUARIO)))
      .map((ur) => ({ COD_USUARIO: ur.COD_USUARIO, NOMBRE_ROL: roleMap.get(ur.COD_ROL) }))
      .filter((r) => r.NOMBRE_ROL);
    return { rows };
  }
  if (upper.startsWith('SELECT COD_ROL, NOMBRE_ROL FROM JRGY_ROL')) {
    const names = new Set(Object.values(binds).map((v) => String(v).toUpperCase()));
    return { rows: dbState.roles.filter((r) => names.has(r.NOMBRE_ROL.toUpperCase())) };
  }
  if (upper.startsWith('SELECT UPPER(NOMBRE_ROL) AS NAME FROM JRGY_ROL')) {
    const names = new Set(Object.values(binds).map((v) => String(v).toUpperCase()));
    return {
      rows: dbState.roles
        .filter((r) => names.has(r.NOMBRE_ROL.toUpperCase()))
        .map((r) => ({ NAME: r.NOMBRE_ROL.toUpperCase() }))
    };
  }
  if (upper.startsWith('INSERT INTO JRGY_ROL')) {
    dbState.seq.rol += 1;
    dbState.roles.push({ COD_ROL: dbState.seq.rol, NOMBRE_ROL: String(binds.role).toUpperCase() });
    return { rowsAffected: 1 };
  }
  if (upper.startsWith('DELETE FROM JRGY_USUARIO_ROL')) {
    dbState.userRoles = dbState.userRoles.filter((ur) => Number(ur.COD_USUARIO) !== Number(binds.id));
    return { rowsAffected: 1 };
  }
  if (upper.startsWith('INSERT INTO JRGY_USUARIO_ROL')) {
    dbState.userRoles.push({ COD_USUARIO: Number(binds.userId), COD_ROL: Number(binds.roleId) });
    return { rowsAffected: 1 };
  }

  // Geo
  if (upper.includes('FROM JRGY_REGION')) {
    return {
      rows: [...dbState.regions]
        .sort((a, b) => a.REGION.localeCompare(b.REGION))
        .map((r) => ({ ID: r.COD_REGION, NOMBRE: r.REGION }))
    };
  }
  if (upper.includes('FROM JRGY_CIUDAD')) {
    return {
      rows: dbState.cities
        .filter((c) => Number(c.COD_REGION) === Number(binds.regionId))
        .sort((a, b) => a.CIUDAD.localeCompare(b.CIUDAD))
        .map((c) => ({ ID: c.COD_CIUDAD, NOMBRE: c.CIUDAD, REGION_ID: c.COD_REGION }))
    };
  }

  // Room types & transfer / clear
  if (upper.includes('FROM JRGY_CAT_TIPO_HABITACION') && upper.includes('WHERE UPPER')) {
    const n = String(binds.nombre || '').toUpperCase();
    return {
      rows: dbState.roomTypes
        .filter((t) => t.TIPO_HABITACION.toUpperCase() === n)
        .map((t) => ({ ID: t.COD_TIPO_HABITACION, TIPO: t.TIPO_HABITACION }))
    };
  }
  if (upper.includes('FROM JRGY_CAT_TIPO_HABITACION')) {
    return {
      rows: [...dbState.roomTypes]
        .sort((a, b) => a.TIPO_HABITACION.localeCompare(b.TIPO_HABITACION))
        .map((t) => ({ ID: t.COD_TIPO_HABITACION, TIPO: t.TIPO_HABITACION }))
    };
  }
  if (upper.startsWith('SELECT COUNT(*) AS CNT FROM JRGY_USUARIO WHERE COD_USUARIO')) {
    const cnt = dbState.users.some((u) => Number(u.COD_USUARIO) === Number(binds.uid)) ? 1 : 0;
    return { rows: [{ CNT: cnt }] };
  }
  if (upper.includes('SELECT COD_RESERVA FROM JRGY_RESERVA WHERE COD_HABITACION')) {
    const latest = dbState.reservations
      .filter((r) => Number(r.COD_HABITACION) === Number(binds.hab))
      .sort((a, b) => new Date(b.FECHA_INICIO) - new Date(a.FECHA_INICIO) || b.COD_RESERVA - a.COD_RESERVA)[0];
    return { rows: latest ? [{ COD_RESERVA: latest.COD_RESERVA }] : [] };
  }
  if (upper.startsWith('UPDATE JRGY_RESERVA SET COD_USUARIO =')) {
    const r = dbState.reservations.find((res) => Number(res.COD_RESERVA) === Number(binds.res));
    if (r) r.COD_USUARIO = Number(binds.uid);
    return { rowsAffected: r ? 1 : 0 };
  }
  if (upper.startsWith('UPDATE JRGY_HABITACION SET COD_USUARIO_OCUPANTE = :UID')) {
    const rm = dbState.rooms.find((h) => Number(h.COD_HABITACION) === Number(binds.hab));
    if (rm) {
      rm.COD_USUARIO_OCUPANTE = Number(binds.uid);
      rm.COD_ESTADO_HABITACION = 2; // OCUPADA
    }
    return { rowsAffected: rm ? 1 : 0 };
  }
  if (upper.includes('FROM JRGY_CAT_ESTADO_RESERVA') && upper.includes('FINALIZADA')) {
    return { rows: [{ COD_ESTADO_RESERVA: 5 }] };
  }
  if (upper.includes('FROM JRGY_CAT_ESTADO_RESERVA WHERE UPPER')) {
    const n = String(binds.nombre || '').toUpperCase();
    const row = dbState.reservationStatuses.find((e) => e.ESTADO_RESERVA.toUpperCase() === n);
    return { rows: row ? [row] : [] };
  }
  if (upper.startsWith('UPDATE JRGY_RESERVA SET COD_ESTADO_RESERVA =')) {
    const r = dbState.reservations.find((res) => Number(res.COD_RESERVA) === Number(binds.res));
    if (r) {
      r.COD_ESTADO_RESERVA = Number(binds.est);
      r.UPDATED_AT = new Date();
    }
    return { rowsAffected: r ? 1 : 0 };
  }
  if (upper.includes('FROM JRGY_CAT_ESTADO_HABITACION') && upper.includes('LIBRE')) {
    return { rows: [{ COD_ESTADO_HABITACION: 1 }] };
  }
  if (upper.startsWith('UPDATE JRGY_HABITACION SET COD_ESTADO_HABITACION = :EST, COD_USUARIO_OCUPANTE = NULL')) {
    const rm = dbState.rooms.find((h) => Number(h.COD_HABITACION) === Number(binds.hab));
    if (rm) {
      rm.COD_ESTADO_HABITACION = Number(binds.est);
      rm.COD_USUARIO_OCUPANTE = null;
    }
    return { rowsAffected: rm ? 1 : 0 };
  }

  // Services / Paquetes / Categories
  if (upper.includes('FROM JRGY_EMPLEADO_HABILIDAD H JOIN JRGY_EMPLEADO E')) {
    const emp = dbState.employees.find((e) => Number(e.COD_USUARIO) === Number(binds.uid));
    if (!emp) return { rows: [] };
    const skills = dbState.employeeSkills
      .filter((sk) => Number(sk.COD_EMPLEADO) === Number(emp.COD_EMPLEADO))
      .map((sk) => ({ TIPO: (sk.CATEGORIA || sk.TIPO || '').toUpperCase() }))
      .filter((sk) => sk.TIPO);
    return { rows: skills };
  }
  if (upper.startsWith('INSERT INTO JRGY_PAQUETE')) {
    if (!dbState.paquetes.includes(Number(binds.id))) dbState.paquetes.push(Number(binds.id));
    return { rowsAffected: 1 };
  }
  if (upper.startsWith('DELETE FROM JRGY_PAQUETE')) {
    dbState.paquetes = dbState.paquetes.filter((id) => id !== Number(binds.id));
    return { rowsAffected: 1 };
  }
  if (upper.startsWith('SELECT COD_TIPO_SERVICIO FROM JRGY_CAT_TIPO_SERVICIO')) {
    const n = String(binds.n || '').toUpperCase();
    const row = dbState.serviceTypes.find((t) => t.NOMBRE.toUpperCase() === n);
    return { rows: row ? [row] : [] };
  }
  if (upper.startsWith('INSERT INTO JRGY_CAT_TIPO_SERVICIO')) {
    const n = String(binds.n || binds.nombre || '').trim().toUpperCase();
    if (n && !dbState.serviceTypes.some((t) => t.NOMBRE.toUpperCase() === n)) {
      dbState.seq.tipoServ += 1;
      dbState.serviceTypes.push({ COD_TIPO_SERVICIO: dbState.seq.tipoServ, NOMBRE: n });
    }
    return { rowsAffected: 1 };
  }
  if (upper.startsWith('SELECT UPPER(NOMBRE) AS NOMBRE FROM JRGY_CAT_TIPO_SERVICIO')) {
    const row = dbState.serviceTypes.find((t) => Number(t.COD_TIPO_SERVICIO) === Number(binds.id));
    return { rows: row ? [{ NOMBRE: row.NOMBRE.toUpperCase() }] : [] };
  }
  if (upper.startsWith('UPDATE JRGY_PROVEEDOR SET CORREO =')) {
    const prov = dbState.providers.find((p) => Number(p.COD_PROVEEDOR) === Number(binds.id));
    if (prov) prov.CORREO = binds.correo || null;
    return { rowsAffected: prov ? 1 : 0 };
  }

  // Employees & Departments
  if (upper.includes('FROM JRGY_EMPLEADO_HABILIDAD WHERE COD_EMPLEADO IN')) {
    const ids = new Set(Object.values(binds).map(Number));
    return { rows: dbState.employeeSkills.filter((h) => ids.has(Number(h.COD_EMPLEADO))) };
  }
  if (upper.includes('SELECT COD_EMPLEADO FROM JRGY_EMPLEADO WHERE COD_USUARIO')) {
    let uid = binds.uid;
    if (uid === undefined) {
      const m = s.match(/COD_USUARIO\s*=\s*(\d+)/i);
      if (m) uid = Number(m[1]);
    }
    const emp = dbState.employees.find((e) => Number(e.COD_USUARIO) === Number(uid));
    return { rows: emp ? [{ COD_EMPLEADO: emp.COD_EMPLEADO }] : [] };
  }
  if (upper.includes('SUM(NVL(SUELDO_BASE, SALARIO))') && upper.includes('GROUP BY COD_DEPARTAMENTO')) {
    const map = new Map();
    dbState.employees.forEach((e) => {
      if (e.COD_DEPARTAMENTO) {
        map.set(e.COD_DEPARTAMENTO, (map.get(e.COD_DEPARTAMENTO) || 0) + Number(e.SUELDO_BASE || 0));
      }
    });
    return {
      rows: Array.from(map.entries()).map(([COD_DEPARTAMENTO, SUELDO_TOTAL]) => ({
        COD_DEPARTAMENTO,
        SUELDO_TOTAL
      }))
    };
  }
  if (upper.includes('CHECKINS_HOY') && upper.includes('CHECKOUTS_HOY')) {
    const today = new Date().toISOString().slice(0, 10);
    const checkins = dbState.reservations.filter((r) => new Date(r.FECHA_INICIO).toISOString().slice(0, 10) === today).length;
    const checkouts = dbState.reservations.filter((r) => new Date(r.FECHA_FIN).toISOString().slice(0, 10) === today).length;
    const openReq = dbState.reservationServices.filter(
      (rs) => !['cancelado', 'cancelada', 'finalizado', 'finalizada', 'listo'].includes(String(rs.ESTADO || 'pendiente').toLowerCase())
    ).length;
    const oos = dbState.rooms.filter((h) => {
      const est = dbState.roomStatuses.find((e) => e.COD_ESTADO_HABITACION === h.COD_ESTADO_HABITACION)?.ESTADO_HABITACION || '';
      return ['MANTENCION', 'MANTENCIÓN', 'FUERA DE SERVICIO'].includes(est.toUpperCase());
    }).length;
    return { rows: [{ CHECKINS_HOY: checkins, CHECKOUTS_HOY: checkouts, PETICIONES_ABIERTAS: openReq, ROOMS_OOS: oos }] };
  }
  if (upper.startsWith('SELECT COD_DEPARTAMENTO FROM JRGY_EMPLEADO WHERE COD_USUARIO')) {
    const emp = dbState.employees.find((e) => Number(e.COD_USUARIO) === Number(binds.id));
    return { rows: emp ? [{ COD_DEPARTAMENTO: emp.COD_DEPARTAMENTO }] : [] };
  }
  if (upper.includes('FROM JRGY_EMPLEADO E JOIN JRGY_USUARIO U')) {
    const depId = binds.depId ? Number(binds.depId) : null;
    const rows = dbState.employees
      .filter((e) => !depId || Number(e.COD_DEPARTAMENTO) === depId)
      .map((e) => {
        const u = dbState.users.find((us) => Number(us.COD_USUARIO) === Number(e.COD_USUARIO));
        const dep = dbState.departments.find((d) => Number(d.COD_DEPARTAMENTO) === Number(e.COD_DEPARTAMENTO));
        const est = dbState.estadosLaborales.find((el) => Number(el.COD_ESTADO_LABORAL) === Number(e.COD_ESTADO_LABORAL));
        return {
          COD_EMPLEADO: e.COD_EMPLEADO,
          COD_USUARIO: e.COD_USUARIO,
          NOMBRE_COMPLETO: u ? `${u.NOMBRE_USUARIO} ${u.APELLIDO1_USUARIO || ''} ${u.APELLIDO2_USUARIO || ''}`.replace(/\s+/g, ' ').trim() : '',
          EMAIL_USUARIO: u ? u.EMAIL_USUARIO : null,
          EMAIL: u ? u.EMAIL_USUARIO : null,
          COD_DEPARTAMENTO: e.COD_DEPARTAMENTO,
          DEPARTAMENTO: dep ? dep.NOMBRE : 'N/D',
          CARGO: e.CARGO,
          ESTADO_LABORAL: est ? est.ESTADO_LABORAL : null
        };
      });
    return { rows };
  }

  // Reservations & Reservation Services / Events
  if (upper.includes('FROM JRGY_RESERVA R') && upper.includes('WHERE R.COD_RESERVA = :ID')) {
    const r = dbState.reservations.find((res) => Number(res.COD_RESERVA) === Number(binds.id));
    return { rows: r ? [formatReservationRow(r)] : [] };
  }
  if (upper.includes('FROM JRGY_EVENTO_RESERVA WHERE COD_RESERVA = :ID')) {
    const rows = dbState.reservationEvents
      .filter((ev) => Number(ev.COD_RESERVA) === Number(binds.id))
      .sort((a, b) => new Date(b.CREATED_AT) - new Date(a.CREATED_AT))
      .map((ev) => ({
        ID: ev.COD_EVENTO_RESERVA,
        RESERVA_ID: ev.COD_RESERVA,
        TIPO_EVENTO: ev.TIPO_EVENTO,
        FECHA_EVENTO: ev.FECHA_EVENTO,
        NOTAS: ev.NOTAS,
        CREATED_AT: ev.CREATED_AT
      }));
    return { rows };
  }
  if (upper.startsWith('INSERT INTO JRGY_EVENTO_RESERVA')) {
    dbState.seq.evento += 1;
    dbState.reservationEvents.push({
      COD_EVENTO_RESERVA: dbState.seq.evento,
      COD_RESERVA: Number(binds.resId),
      TIPO_EVENTO: binds.tipo,
      FECHA_EVENTO: new Date(),
      NOTAS: binds.notas || null,
      CREATED_BY: binds.userId,
      CREATED_AT: new Date()
    });
    return { rowsAffected: 1 };
  }
  if (upper.includes('FROM JRGY_USUARIO WHERE COD_USUARIO = :ID')) {
    const u = dbState.users.find((us) => Number(us.COD_USUARIO) === Number(binds.id));
    return { rows: u ? [u] : [] };
  }
  if (upper.includes('FROM JRGY_SERVICIO WHERE COD_SERVICIO = :ID')) {
    const svc = dbState.services.find((sv) => Number(sv.COD_SERVICIO) === Number(binds.id));
    return { rows: svc ? [svc] : [] };
  }
  if (upper.includes('FROM JRGY_SERVICIO_HORARIO WHERE COD_SERVICIO = :SID')) {
    return { rows: dbState.serviceSchedules.filter((h) => Number(h.COD_SERVICIO) === Number(binds.sid)) };
  }
  if (upper.includes('FROM JRGY_RESERVA_SERVICIO RS') && upper.includes('WHERE RS.COD_RESERVA_SERVICIO = :ITEMID')) {
    const rs = dbState.reservationServices.find(
      (item) => Number(item.COD_RESERVA_SERVICIO) === Number(binds.itemId) && Number(item.COD_RESERVA) === Number(binds.resId)
    );
    if (!rs) return { rows: [] };
    const svc = dbState.services.find((sv) => Number(sv.COD_SERVICIO) === Number(rs.COD_SERVICIO));
    const ts = svc ? dbState.serviceTypes.find((t) => t.COD_TIPO_SERVICIO === svc.COD_TIPO_SERVICIO) : null;
    return {
      rows: [
        {
          ...rs,
          NOMBRE: svc ? svc.NOMBRE : null,
          TIPO_SERVICIO: ts ? ts.NOMBRE : null,
          PRECIO: svc ? svc.PRECIO : rs.PRECIO_UNIT
        }
      ]
    };
  }
  if (upper.includes('FROM JRGY_RESERVA_SERVICIO RS') && upper.includes('WHERE RS.COD_RESERVA_SERVICIO = :ID')) {
    const rs = dbState.reservationServices.find((item) => Number(item.COD_RESERVA_SERVICIO) === Number(binds.id));
    if (!rs) return { rows: [] };
    const svc = dbState.services.find((sv) => Number(sv.COD_SERVICIO) === Number(rs.COD_SERVICIO));
    const ts = svc ? dbState.serviceTypes.find((t) => t.COD_TIPO_SERVICIO === svc.COD_TIPO_SERVICIO) : null;
    return {
      rows: [
        {
          ...rs,
          NOMBRE: svc ? svc.NOMBRE : null,
          TIPO_SERVICIO: ts ? ts.NOMBRE : null
        }
      ]
    };
  }

  console.warn('[MockOracle] Unhandled SQL statement:', s);
  return { rows: [] };
}

function createMockConnection() {
  return {
    async execute(sql, binds = {}, _options = {}) {
      const trimmed = String(sql || '').trim();
      const procMatch = trimmed.match(/BEGIN\s+([A-Z0-9_]+)\s*\(/i);
      if (procMatch) {
        return executeProc(procMatch[1].toUpperCase(), binds);
      }
      return executeSql(trimmed, binds);
    },
    async commit() {},
    async rollback() {},
    async close() {}
  };
}

module.exports = {
  createMockConnection,
  resetMockState
};
