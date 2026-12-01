// services/alarmDecision.js
// -----------------------------------------------------------------------------
// Reglas PURAS (sin base de datos ni red) de los recordatorios: se pueden probar de forma aislada.
//  - isAlarmValid: las mismas reglas de negocio de alarmValidator.service.js (anemia / dosis registradas).
//  - estado del envío: se guarda DENTRO de alarm_execution.respu_expo (JSON, 500 caracteres), sin cambiar la
//    estructura de la tabla. Mantiene la forma anterior ({"data":{"status":"ok","id":"..."}}) y agrega:
//        rcpt: "pending" | "ok" | "error:<codigo>"   (recibo de Expo)
//        at:   hora UTC del último envío
//        ack:  hora en que la app confirmó que recibió/abrió la notificación
//  - decideSend: decide si corresponde enviar (1.er envío o reintento) a una usuaria.
// -----------------------------------------------------------------------------
const MAX_LEN = 500;

function isAlarmValid({ idalar, total, hemoglo }) {
  if (hemoglo === null || hemoglo === undefined || Number.isNaN(hemoglo)) return false;
  const tieneAnemia = hemoglo < 11;
  if (!tieneAnemia) {
    if ([4, 5].includes(idalar)) return false;
    if ([1, 2].includes(idalar)) return total < 1;
    if (idalar === 3) return total === 1;
    return false;
  }
  if ([1, 2, 4, 5].includes(idalar)) return total < 2;
  if (idalar === 3) return total === 2;
  return false;
}

function ticketError(t) {
  return (t && t.details && t.details.error) || (t && t.message ? "error" : "error");
}

/** Lee el estado guardado en respu_expo (formato nuevo o el anterior). */
function parseExecState(row) {
  const out = { ticketId: null, rcpt: null, at: null, ack: null, via: null };
  const raw = row && row.respu_expo;
  if (!raw) return out;
  let j = null;
  try { j = JSON.parse(raw); } catch { /* texto cortado a 500 caracteres: se usa el respaldo de abajo */ }
  if (j && typeof j === "object") {
    const d = Array.isArray(j.data) ? j.data[0] : j.data;
    if (d) {
      out.ticketId = d.id || null;
      if (d.status === "error") out.rcpt = `error:${ticketError(d)}`;
      else if (d.status === "ok" && d.id) out.rcpt = "pending";
    }
    if (j.error) out.rcpt = `error:${String(j.error).slice(0, 40)}`;
    if (j.rcpt) out.rcpt = j.rcpt;
    out.at = j.at || null;
    out.ack = j.ack || null;
    out.via = j.via || null;
    return out;
  }
  const id = String(raw).match(/"id"\s*:\s*"([0-9a-fA-F-]{36})"/);
  if (id) { out.ticketId = id[1]; out.rcpt = "pending"; }
  else if (/"status"\s*:\s*"error"/.test(raw)) out.rcpt = "error:legacy";
  return out;
}

/** Arma el texto de respu_expo (siempre JSON válido y <= 500 caracteres). */
function buildRespu({ ticket, rcpt, at, ack }) {
  const o = {};
  if (ticket) {
    const d = { status: ticket.status };
    if (ticket.id) d.id = ticket.id;
    if (ticket.status === "error") {
      d.message = String(ticket.message || "").slice(0, 90);
      if (ticket.details && ticket.details.error) d.details = { error: ticket.details.error };
    }
    o.data = d;
  }
  if (rcpt) o.rcpt = rcpt;
  if (at) o.at = at;
  if (ack) o.ack = ack;
  let s = JSON.stringify(o);
  if (s.length > MAX_LEN && o.data) { delete o.data.message; s = JSON.stringify(o); }
  return s.length > MAX_LEN ? s.slice(0, MAX_LEN) : s;
}

/** Actualiza solo un campo (recibo o confirmación) conservando el resto del JSON. */
function patchRespu(raw, patch) {
  let j = null;
  try { j = JSON.parse(raw); } catch {}
  if (!j || typeof j !== "object") {
    const st = parseExecState({ respu_expo: raw });
    j = {};
    if (st.ticketId) j.data = { status: "ok", id: st.ticketId };
    if (st.rcpt) j.rcpt = st.rcpt;
    if (st.at) j.at = st.at;
  }
  Object.assign(j, patch);
  let s = JSON.stringify(j);
  if (s.length > MAX_LEN && j.data) { delete j.data.message; s = JSON.stringify(j); }
  return s.length > MAX_LEN ? s.slice(0, MAX_LEN) : s;
}

/**
 * ¿Corresponde enviar ahora?  Devuelve { send, reason, attempt }.
 *  row = registro de alarm_execution de hoy (o null si aún no se envió ninguno)
 */
function decideSend({ row, valid, nowMs, policy, userToken }) {
  if (!valid) return { send: false, reason: row ? "cumplida" : "no aplica" };

  if (!row) return { send: true, reason: "primer envío", attempt: 1 };

  const attempts = Number(row.nro_reinte) || 0;
  if (attempts >= policy.MAX_ATTEMPTS) return { send: false, reason: "máximo de intentos" };

  const st = parseExecState(row);
  if (st.ack) return { send: false, reason: "confirmada por la app" };

  // La usuaria cambió de token (reinstaló / otro celular): el envío anterior fue a otro destino
  if (row.expopushtoken && userToken && row.expopushtoken !== userToken) {
    return { send: true, reason: "token nuevo", attempt: attempts + 1 };
  }

  if (st.rcpt === "ok" && policy.STOP_ON_RECEIPT_OK) return { send: false, reason: "entregada (recibo Expo ok)" };
  if (st.rcpt && st.rcpt.startsWith("error:DeviceNotRegistered")) return { send: false, reason: "token no registrado en Expo" };

  const lastMs = st.at ? Date.parse(st.at) : row.created_at ? new Date(row.created_at).getTime() : 0;
  const waitMs = (st.rcpt === "pending" ? policy.RECEIPT_WAIT_MIN : policy.RETRY_GAP_MIN) * 60000;
  if (lastMs && nowMs - lastMs < waitMs) {
    return { send: false, reason: st.rcpt === "pending" ? "esperando recibo" : "esperando para reintentar" };
  }
  return { send: true, reason: "reintento", attempt: attempts + 1 };
}

module.exports = { isAlarmValid, parseExecState, buildRespu, patchRespu, decideSend };
