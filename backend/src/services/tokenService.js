const crypto = require('crypto');
const config = require('../config');

function buildToken(userId, issuedAt, expiresAt) {
  const uid = Number(userId);
  const iat36 = Math.floor(issuedAt.getTime() / 1000).toString(36);
  const exp36 = Math.floor(expiresAt.getTime() / 1000).toString(36);
  const nonce = crypto.randomBytes(6).toString('hex');
  const payload = `${uid}.${iat36}.${exp36}.${nonce}`;
  const sig = crypto.createHmac('sha256', config.appKey).update(payload).digest('base64url');
  return `${payload}.${sig}`;
}

async function generateToken(conn, userId) {
  const issuedAt = new Date();
  // Guardamos un objeto Date para que Oracle lo maneje como DATE y evitar ORA-01861
  const expiresAt = new Date(issuedAt.getTime() + config.tokenTtlHours * 60 * 60 * 1000);
  const token = buildToken(userId, issuedAt, expiresAt);

  await conn.execute(
    `BEGIN JRGY_PRO_TOKEN_CREAR(:userId, :token, :expiresAt); END;`,
    { userId, token, expiresAt },
    { autoCommit: true }
  );

  return token;
}

async function revokeToken(conn, token) {
  await conn.execute(
    `BEGIN JRGY_PRO_TOKEN_REVOCAR(:token); END;`,
    { token },
    { autoCommit: true }
  );
}

async function revokeAllTokensForUser(conn, userId) {
  await conn.execute(
    `BEGIN JRGY_PRO_TOKEN_REVOCAR_USUARIO(:userId); END;`,
    { userId },
    { autoCommit: true }
  );
}

module.exports = {
  generateToken,
  revokeToken,
  revokeAllTokensForUser
};
