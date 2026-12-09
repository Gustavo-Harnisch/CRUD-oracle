const express = require('express');
const oracledb = require('oracledb');
const { asyncHandler } = require('../utils/errors');
const { withConnection } = require('../db');

const router = express.Router();

router.get(
  '/geo/regions',
  asyncHandler(async (_req, res) => {
    const regions = await withConnection(async (conn) => {
      const result = await conn.execute(
        `BEGIN JRGY_PRO_REGION_LISTAR(:cur); END;`,
        { cur: { dir: oracledb.BIND_OUT, type: oracledb.CURSOR } }
      );
      const cur = result.outBinds.cur;
      const rows = (await cur.getRows()) || [];
      await cur.close();
      return rows.map((r) => ({ id: r.ID, nombre: r.NOMBRE }));
    });
    res.json(regions);
  })
);

router.get(
  '/geo/regions/:regionId/cities',
  asyncHandler(async (req, res) => {
    const regionId = Number(req.params.regionId);
    if (!regionId) return res.json([]);

    const cities = await withConnection(async (conn) => {
      const result = await conn.execute(
        `BEGIN JRGY_PRO_CIUDAD_LISTAR(:regionId, :cur); END;`,
        {
          regionId,
          cur: { dir: oracledb.BIND_OUT, type: oracledb.CURSOR }
        }
      );
      const cur = result.outBinds.cur;
      const rows = (await cur.getRows()) || [];
      await cur.close();
      return rows.map((c) => ({
        id: c.ID,
        nombre: c.NOMBRE,
        regionId: c.REGION_ID
      }));
    });

    res.json(cities);
  })
);

module.exports = router;
