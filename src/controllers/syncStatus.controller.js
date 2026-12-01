// controllers/syncStatus.controller.js
// -----------------------------------------------------------------------------
// Estado de sincronización de la gestante autenticada: cuántos registros tiene el SERVIDOR de cada tabla
// y cuántas fotos de suplementos existen realmente en el disco del servidor. La app lo compara con lo que
// tiene en el celular después de cada sincronización para confirmar que el servidor quedó igual
// (y, si no, reintenta enviar).
// -----------------------------------------------------------------------------
const fs = require("fs");
const path = require("path");
const db = require("../config/db");
const { StatusCodes, ReasonPhrases } = require("http-status-codes");
const { StatusMessage } = require("../utils/statusMessage");

const FOTOS_DIR = path.join(__dirname, "..", "fotoscapture");

const getSyncStatus = async (req, res) => {
  try {
    const iduser = req.userid;
    if (!iduser) return res.status(401).json({ error: StatusMessage.UNAUTHORIZED });

    const [etapa, eventos, suple, agenda, dias, hemo, likes] = await Promise.all([
      db.T05_etapagesta.count({ where: { id: iduser } }),
      db.T05_regisevent.count({ where: { iduser } }),
      db.T05_suplement.count({ where: { iduser } }),
      db.T05_agenda_gestacional.count({ where: { id: iduser } }),
      db.T05_dias_gestacion.count({ where: { iduser } }),
      db.T05_regishemoglo.count({ where: { iduser } }),
      db.T05_valoracionmenu.count({ where: { iduser } }),
    ]);

    const fotosRows = await db.T05_suplement.findAll({ where: { iduser }, attributes: ["foto"], raw: true });
    const nombres = [...new Set(fotosRows.map((r) => r.foto).filter(Boolean))];
    const missing = nombres.filter((n) => !fs.existsSync(path.join(FOTOS_DIR, path.basename(n))));

    // El celular puede enviar sus fotos {name,size}: se responde cuáles faltan o están incompletas
    const needUpload = [];
    const sent = req.body && Array.isArray(req.body.photos) ? req.body.photos.slice(0, 1500) : [];
    for (const p of sent) {
      if (!p || typeof p.name !== "string") continue;
      const base = path.basename(p.name);
      const fp = path.join(FOTOS_DIR, base);
      let st = null;
      try { st = fs.statSync(fp); } catch {}
      if (!st || (Number(p.size) > 0 && st.size !== Number(p.size))) needUpload.push(p.name);
    }

    // Foto de perfil: el servidor guarda el NOMBRE del archivo en users.profileImage y el archivo en fotoscapture
    const u = await db.User.findOne({ where: { id: iduser }, attributes: ["profileImage", "expopushtoken"], raw: true });
    const perfil = u && u.profileImage ? path.basename(String(u.profileImage).split("?")[0].replace(/\\/g, "/")) : "";
    const profileMissing = !!perfil && !fs.existsSync(path.join(FOTOS_DIR, perfil));

    return res.status(StatusCodes.OK).json({
      status: ReasonPhrases.OK,
      message: StatusMessage.SUCCESS,
      data: {
        counts: { etapa, eventos, suplementos: suple, agenda, dias, hemoglobina: hemo, likes },
        photos: { expected: nombres.length, missing: missing.length, profileMissing, needUpload },
        // Para que lleguen las notificaciones, users.expopushtoken del servidor debe ser el del celular actual
        token: {
          serverHasToken: !!(u && u.expopushtoken),
          matches: !(req.body && typeof req.body.expopushtoken === "string" && req.body.expopushtoken) || (u && u.expopushtoken) === req.body.expopushtoken,
        },
      },
    });
  } catch (error) {
    console.log(error);
    return res.status(500).json({ error: StatusMessage.INTERNAL_SERVER_ERROR });
  }
};

module.exports = { getSyncStatus };
