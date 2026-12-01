const { Op } = require("sequelize");
const db = require("../config/db");
const { isAlarmValid } = require("./alarmDecision");

async function getHemoglobina(userId) {
  const result = await db.T05_etapagesta.findOne({
    where: { id: userId },
    attributes: ["hemoglo"],
  });
  return result ? Number(result.hemoglo) : null;
}

async function getTotalSuplementos(userId, fecha) {
  return await db.T05_suplement.count({
    where: {
      iduser: userId,
      fecha,
    },
  });
}

/*
async function validateAlarm({ alarm, userId, fecha }) {
  const total = await getTotalSuplementos(userId, fecha);
  const hemoglo = await getHemoglobina(userId);
  console.log('hemoglo okas : ',hemoglo);
  // ❌ NO anemia → no alarmas 4 y 5
  if ((alarm.idalar === 4 || alarm.idalar === 5) && hemoglo !== null && hemoglo >= 11) {
    return false;
  }

  // 🔴 alarmas 1 y 2
  if ([1, 2].includes(alarm.idalar)) {
    return total < 1;
  }

  // 🟢 alarma 3
  if (alarm.idalar === 3) {
    return total === 1 || total === 2;
  }

  // 🟡 alarmas 4 y 5
  if ([4, 5].includes(alarm.idalar)) {
    return total < 2;
  }

  return false;
}
*/

// Misma regla de siempre (anemia / dosis del día); vive en alarmDecision.js para usarse también en el barrido por lotes
async function validateAlarm({ alarm, userId, fecha }) {
  const total = await getTotalSuplementos(userId, fecha);
  const hemoglo = await getHemoglobina(userId);
  if (hemoglo === null) {
    console.log("⛔ Hemoglobina no encontrada", { userId });
    return false;
  }
  return isAlarmValid({ idalar: alarm.idalar, total, hemoglo });
}

module.exports = { validateAlarm };
