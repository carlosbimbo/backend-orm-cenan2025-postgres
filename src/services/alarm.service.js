// services/alarm.service.js
// -----------------------------------------------------------------------------
// Barrido de recordatorios de hierro. MISMA lógica de negocio de siempre (horarios de alarmTimes.js, reglas
// de anemia / dosis del día, hasta 4 envíos por alarma) pero:
//   1. Procesa a TODAS las usuarias por lotes (pocas consultas y hasta 100 mensajes por petición a Expo),
//      en vez de consultar y enviar una por una: el barrido dura segundos aunque haya miles de usuarias.
//   2. Los reintentos ya no son "a ciegas": un reintento solo sale si el envío anterior NO quedó confirmado
//      (recibo de Expo "ok" o confirmación de la app) y pasó el tiempo de espera.
//   3. Valida de nuevo justo antes de enviar: si en ese instante la usuaria ya registró su toma, no se envía.
//   4. Los mensajes llevan vigencia (ttl): si el celular no puede recibirlos pronto, caducan y no llegan
//      horas después ni de golpe.
//   5. Un solo barrido a la vez (cron + endpoint manual ya no pueden duplicar envíos).
// El estado de cada envío se guarda en alarm_execution.respu_expo (sin cambiar la estructura de la tabla).
// -----------------------------------------------------------------------------
const moment = require("moment-timezone");
const { Op } = require("sequelize");
const db = require("../config/db");
const alarmTimes = require("../config/alarmTimes");
const policy = require("../config/alarmPolicy");
const { sendPushBatch, getPushReceipts, buildMessage } = require("./pushNotification.service");
const { isAlarmValid, parseExecState, buildRespu, patchRespu, decideSend } = require("./alarmDecision");
const { markEstado } = require("./alarmColumns");

const TZ = "America/Lima";
const TOKEN_RE = /^Expo(nent)?PushToken\[.+\]$/;

let running = false;
// ¿Hay envíos esperando recibo de Expo? Fuera de los horarios y sin pendientes el barrido NO toca la base de datos.
let hasPending = true;
// Usuarias con token y hemoglobina: se leen completas como máximo cada USERS_CACHE_SEC segundos
let cache = { at: 0, users: null, hemoById: null };

const chunk = (arr, n) => { const out = []; for (let i = 0; i < arr.length; i += n) out.push(arr.slice(i, i + n)); return out; };
async function inGroups(items, size, fn) { for (const g of chunk(items, size)) await Promise.all(g.map(fn)); }

// Cantidad de tomas registradas hoy por usuaria (una sola consulta; opcionalmente solo para algunas usuarias)
async function loadTotals(fecha, userIds) {
  const where = { fecha };
  if (userIds) where.iduser = { [Op.in]: userIds };
  const rows = await db.T05_suplement.findAll({
    attributes: ["iduser", [db.sequelize.fn("COUNT", db.sequelize.col("idsuple")), "total"]],
    where,
    group: ["iduser"],
    raw: true,
  });
  return new Map(rows.map((r) => [String(r.iduser), Number(r.total) || 0]));
}

// Consulta los recibos de Expo de los envíos que seguían "pendientes" y guarda el resultado
async function refreshReceipts(execs, nowMs) {
  const pending = [];
  for (const e of execs) {
    const st = parseExecState(e);
    if (st.rcpt !== "pending" || !st.ticketId || st.ack) continue;
    const sentMs = st.at ? Date.parse(st.at) : e.created_at ? new Date(e.created_at).getTime() : 0;
    if (nowMs - sentMs < 20000) continue; // Expo aún está procesando el envío
    pending.push({ e, id: st.ticketId });
  }
  if (!pending.length) return 0;

  let resolved = 0;
  const okIds = [];
  const badIds = [];
  const invalidIds = [];
  for (const part of chunk(pending, 1000)) {
    const map = await getPushReceipts(part.map((p) => p.id));
    if (!map) continue; // sin respuesta: se vuelve a intentar en el siguiente barrido
    await inGroups(part, 25, async ({ e, id }) => {
      const r = map[id];
      if (!r) return; // recibo todavía no disponible
      const rcpt = r.status === "ok" ? "ok" : `error:${(r.details && r.details.error) || "error"}`;
      if (rcpt.startsWith("error:DeviceNotRegistered")) {
        console.warn(`⚠️ Token no registrado en Expo (user ${e.user_id}, alarma ${e.idalar}): la app lo renueva al abrirse`);
      }
      const next = patchRespu(e.respu_expo, { rcpt });
      await e.update({ respu_expo: next });
      e.respu_expo = next;
      if (rcpt === "ok") okIds.push(e.id);
      else if (rcpt.startsWith("error:DeviceNotRegistered")) invalidIds.push(e.id);
      else badIds.push(e.id);
      resolved += 1;
    });
  }
  // Columnas opcionales (si existen): una sola sentencia por estado
  await markEstado({ ids: okIds, estado: "entregada_expo", entregada: true });
  await markEstado({ ids: invalidIds, estado: "token_invalido" });
  await markEstado({ ids: badIds, estado: "error" });
  return resolved;
}

async function runPass() {
  const now = moment().tz(TZ);
  const nowMs = now.valueOf();
  const fecha = now.format("YYYY-MM-DD");
  const stats = { fecha, due: 0, users: 0, candidates: 0, sent: 0, skipped: {}, failedChunks: 0 };
  const skip = (reason) => { stats.skipped[reason] = (stats.skipped[reason] || 0) + 1; };

  // Alarmas cuya hora ya pasó y siguen dentro de su ventana
  const due = alarmTimes.filter((a) => {
    const at = now.clone().hour(a.hour).minute(a.minute).second(0).millisecond(0);
    const minutes = (nowMs - at.valueOf()) / 60000;
    return minutes >= 0 && minutes <= policy.windowMin(a.idalar);
  });
  stats.due = due.length;

  // Fuera de horario y sin recibos pendientes: no hay nada que hacer ni se consulta la base de datos
  if (!due.length && !hasPending) { stats.idle = true; return stats; }

  // Envíos de hoy y recibos de Expo (para saber qué ya llegó y no repetirlo)
  const execs = await db.AlarmExecution.findAll({ where: { fecha } });
  await refreshReceipts(execs, nowMs);
  hasPending = execs.some((e) => { const st = parseExecState(e); return st.rcpt === "pending" && !st.ack; });
  if (!due.length) return stats;

  // Usuarias con token y hemoglobina (con caché corta) + tomas de hoy (siempre al instante)
  let users;
  let hemoById;
  if (policy.USERS_CACHE_SEC > 0 && cache.users && nowMs >= cache.at && nowMs - cache.at < policy.USERS_CACHE_SEC * 1000) {
    ({ users, hemoById } = cache);
  } else {
    users = (
      await db.User.findAll({
        where: { expopushtoken: { [Op.and]: [{ [Op.ne]: null }, { [Op.ne]: "" }] } },
        attributes: ["id", "expopushtoken"],
        raw: true,
      })
    ).filter((u) => TOKEN_RE.test(String(u.expopushtoken)));
    const hemoRows = users.length ? await db.T05_etapagesta.findAll({ attributes: ["id", "hemoglo"], raw: true }) : [];
    hemoById = new Map(hemoRows.map((h) => [String(h.id), h.hemoglo === null || h.hemoglo === "" ? null : Number(h.hemoglo)]));
    cache = { at: nowMs, users, hemoById };
  }
  stats.users = users.length;
  if (!users.length) return stats;

  const totals = await loadTotals(fecha);
  const execByKey = new Map(execs.map((e) => [`${e.user_id}|${e.idalar}`, e]));

  // 1) Quiénes deben recibir cada alarma ahora
  let candidates = [];
  for (const alarm of due) {
    for (const user of users) {
      const uid = String(user.id);
      const valid = isAlarmValid({ idalar: alarm.idalar, total: totals.get(uid) || 0, hemoglo: hemoById.has(uid) ? hemoById.get(uid) : null });
      const row = execByKey.get(`${uid}|${alarm.idalar}`) || null;
      const d = decideSend({ row, valid, nowMs, policy, userToken: user.expopushtoken });
      if (!d.send) { skip(d.reason); continue; }
      candidates.push({ alarm, user, row, attempt: d.attempt, reason: d.reason });
    }
  }
  stats.candidates = candidates.length;
  if (!candidates.length) return stats;

  // 2) Validación en tiempo real, justo antes de enviar: quien registró su toma hace unos segundos ya no recibe nada
  const fresh = await loadTotals(fecha, [...new Set(candidates.map((c) => c.user.id))]);
  candidates = candidates.filter((c) => {
    const uid = String(c.user.id);
    const still = isAlarmValid({ idalar: c.alarm.idalar, total: fresh.get(uid) || 0, hemoglo: hemoById.has(uid) ? hemoById.get(uid) : null });
    if (!still) { skip("registró su toma justo ahora"); return false; }
    return true;
  });

  // 3) Envío por lotes y guardado del estado de cada envío
  const atIso = new Date(nowMs).toISOString();
  const toCreate = [];
  const toUpdate = [];
  for (const group of chunk(candidates, policy.CHUNK)) {
    const messages = group.map((c) => buildMessage({ token: c.user.expopushtoken, alarm: c.alarm, fecha, ttlSec: policy.ttlSec(c.alarm.idalar) }));
    const res = await sendPushBatch(messages);
    if (!res.ok) {
      // Falla de red/Expo: NO se gasta ningún intento; se reintenta en el siguiente barrido
      stats.failedChunks += 1;
      console.error(`❌ Lote de ${group.length} no enviado (${res.error}${res.status ? ` HTTP ${res.status}` : ""}); se reintenta en el próximo barrido`);
      continue;
    }
    group.forEach((c, i) => {
      const t = res.tickets[i];
      const rcpt = t && t.status === "ok" && t.id ? "pending" : `error:${(t && t.details && t.details.error) || "error"}`;
      const respu = buildRespu({ ticket: t, rcpt, at: atIso });
      stats.sent += 1;
      console.log(`📤 Alarma ${c.alarm.idalar} → user ${c.user.id} | intento ${c.attempt}/${policy.MAX_ATTEMPTS} (${c.reason}) | ticket: ${t && t.status}`);
      if (c.row) toUpdate.push({ row: c.row, attempt: c.attempt, respu, token: c.user.expopushtoken });
      else toCreate.push({ user_id: c.user.id, idalar: c.alarm.idalar, fecha, nro_reinte: c.attempt, respu_expo: respu, expopushtoken: c.user.expopushtoken });
    });
  }

  let created = [];
  if (toCreate.length) created = (await db.AlarmExecution.bulkCreate(toCreate)) || [];
  await inGroups(toUpdate, 25, (u) => u.row.update({ nro_reinte: u.attempt, respu_expo: u.respu, expopushtoken: u.token }));
  if (toCreate.length || toUpdate.length) hasPending = true;
  // Columnas opcionales (si existen): estado "enviada" para todos los envíos de este barrido en una sola sentencia
  await markEstado({ ids: [...created.map((c) => c.id), ...toUpdate.map((u) => u.row.id)].filter(Boolean), estado: "enviada" });
  return stats;
}

async function processAlarms(trigger = "") {
  if (running) {
    console.log("⚠️ Ya hay un barrido de alarmas en curso; se omite este");
    return { skipped: true };
  }
  running = true;
  const t0 = Date.now();
  try {
    const stats = await runPass();
    const ms = Date.now() - t0;
    stats.ms = ms;
    if (stats.idle) console.log(`⏱ Barrido de alarmas ${trigger}: sin trabajo (fuera de horario)`);
    else console.log(`⏱ Barrido de alarmas ${trigger} en ${ms} ms:`, JSON.stringify(stats));
    if (ms > policy.SLOW_SWEEP_MS) console.warn(`⚠️ Barrido lento (${ms} ms): revisar la base de datos (índices de sql/alarm_execution_estado.sql)`);
    return stats;
  } finally {
    running = false;
  }
}

/**
 * La app confirma que recibió/abrió la notificación: se detienen los reintentos de esa alarma para hoy.
 * items = [{ idalar, fecha? }]  (fecha por omisión: hoy en Lima)
 */
async function ackAlarms(userId, items) {
  const today = moment().tz(TZ).format("YYYY-MM-DD");
  const ackAt = moment().tz(TZ).format("HH:mm:ss");
  let updated = 0;
  for (const it of Array.isArray(items) ? items.slice(0, 20) : []) {
    const idalar = Number(it && it.idalar);
    if (!Number.isInteger(idalar)) continue;
    const fecha = it.fecha && /^\d{4}-\d{2}-\d{2}$/.test(String(it.fecha)) ? String(it.fecha) : today;
    const mine = await db.AlarmExecution.findOne({ where: { user_id: userId, idalar, fecha } });
    if (!mine) continue;
    // La notificación llega al DISPOSITIVO (token), no a una persona: si en el mismo celular hay varias cuentas,
    // todas las filas enviadas a ese token (mismo idalar y fecha) quedan confirmadas.
    let rows = [mine];
    if (mine.expopushtoken) {
      rows = await db.AlarmExecution.findAll({ where: { expopushtoken: mine.expopushtoken, idalar, fecha } });
      if (!rows.some((r) => r.id === mine.id)) rows.push(mine);
    }
    const via = ["recv", "tray", "tap"].includes(it.via) ? it.via : "app";
    const ids = [];
    for (const row of rows) {
      const st = parseExecState(row);
      // Ya confirmada: solo se mejora si ahora la usuaria TOCÓ la notificación (la evidencia más fuerte)
      if (st.ack && !(via === "tap" && st.via !== "tap")) continue;
      await row.update({ respu_expo: patchRespu(row.respu_expo, { ack: ackAt, via, rcpt: st.rcpt === "pending" ? "ok" : st.rcpt || "ok" }) });
      ids.push(row.id);
    }
    if (ids.length) {
      await markEstado({ ids, estado: "confirmada_app", confirmada: true, via });
      updated += ids.length;
      console.log(`✅ Confirmación de la app: alarma ${idalar} (${fecha}) vía ${via} → ${ids.length} registro(s)`);
    }
  }
  return updated;
}

module.exports = { processAlarms, ackAlarms };
