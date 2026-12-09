const oracledb = require('oracledb');
const { AppError } = require('../utils/errors');
const config = require('../config');

function normalizeRoleNames(roleNames) {
  const normalized = roleNames.map((r) => String(r || '').trim().toUpperCase()).filter(Boolean);
  return Array.from(new Set(normalized));
}

function buildNamedPlaceholders(prefix, items) {
  const binds = {};
  const placeholders = items
    .map((_, idx) => {
      const key = `${prefix}${idx}`;
      binds[key] = items[idx];
      return `:${key}`;
    })
    .join(', ');
  return { placeholders, binds };
}

async function fetchUserRoles(conn, userId) {
  const res = await conn.execute(
    `BEGIN JRGY_PRO_USUARIO_GET(:id, :cursor); END;`,
    { id: userId, cursor: { dir: oracledb.BIND_OUT, type: oracledb.CURSOR } }
  );
  const cursor = res.outBinds.cursor;
  const rows = await cursor.getRows(1);
  await cursor.close();
  const user = (rows || [])[0];
  const rolesCsv = user ? user.ROLES : '';
  return (rolesCsv || '').split(',').filter(Boolean);
}

async function fetchUserWithRoles(conn, userId) {
  const res = await conn.execute(
    `BEGIN JRGY_PRO_USUARIO_GET(:id, :cursor); END;`,
    { id: userId, cursor: { dir: oracledb.BIND_OUT, type: oracledb.CURSOR } }
  );
  const cursor = res.outBinds.cursor;
  const rows = await cursor.getRows(1);
  await cursor.close();
  const user = (rows || [])[0];
  if (!user) return null;
  const roles = (user.ROLES || '').split(',').filter(Boolean);

  return {
    id: user.COD_USUARIO,
    name: user.NOMBRE_USUARIO,
    apellido1: user.APELLIDO1_USUARIO,
    apellido2: user.APELLIDO2_USUARIO,
    email: user.EMAIL_USUARIO,
    telefono: user.TELEFONO_USUARIO,
    roles
  };
}

async function fetchUsersWithRoles(conn) {
  const res = await conn.execute(
    `BEGIN JRGY_PRO_USUARIO_LISTAR(:cursor); END;`,
    { cursor: { dir: oracledb.BIND_OUT, type: oracledb.CURSOR } }
  );
  const cursor = res.outBinds.cursor;
  const rows = await cursor.getRows();
  await cursor.close();

  return (rows || []).map((u) => ({
    id: u.COD_USUARIO,
    name: u.NOMBRE_USUARIO,
    apellido1: u.APELLIDO1_USUARIO,
    apellido2: u.APELLIDO2_USUARIO,
    email: u.EMAIL_USUARIO,
    telefono: u.TELEFONO_USUARIO,
    roles: (u.ROLES || '').split(',').filter(Boolean)
  }));
}

function ensureExists(entity, message) {
  if (!entity) {
    throw new AppError(message, 404);
  }
}

async function ensureBaseRoles(conn) {
  const baseRoles = normalizeRoleNames([
    'USER',
    'EMPLOYEE',
    ...(config.adminRoles || [])
  ]);

  if (!baseRoles.length) {
    return;
  }

  await conn.execute(
    `BEGIN JRGY_PRO_ROLES_ASEGURAR(:rolesJson); END;`,
    { rolesJson: JSON.stringify(baseRoles) },
    { autoCommit: true }
  );
}

module.exports = {
  fetchUserRoles,
  fetchUserWithRoles,
  fetchUsersWithRoles,
  normalizeRoleNames,
  ensureExists,
  ensureBaseRoles
};
