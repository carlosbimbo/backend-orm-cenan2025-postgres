// services/alarmColumns.js
// -----------------------------------------------------------------------------
// Columnas OPCIONALES de alarm_execution para consultar fácilmente si una notificación llegó / fue vista:
//     estado_entrega  varchar(20)   enviada | entregada_expo | confirmada_app | error | token_invalido
//     entregada_at    timestamptz   Expo confirmó la entrega al dispositivo/FCM
//     confirmada_at   timestamptz   la app confirmó que la recibió o la usuaria la abrió
//     confirmada_via  varchar(10)   recv (app abierta) | tray (bandeja) | tap (la tocó)
// El script sql/alarm_execution_estado.sql las crea (todas aceptan NULL: no afectan nada de lo existente).
//
// Este módulo NO depende de que existan: al arrancar consulta information_schema y solo escribe las columnas
// que encuentra. Si no se ejecutó el script, simplemente no hace nada (el estado igual queda en respu_expo).
// Una sola sentencia UPDATE por cambio de estado (no una por usuaria).
// -----------------------------------------------------------------------------
const db = require("../config/db");

let known = null;
let checkedAt = 0;
const RECHECK_MS = 10 * 60 * 1000;

async function availableColumns() {
  if (known && Date.now() - checkedAt < RECHECK_MS) return known;
  try {
    const [rows] = await db.sequelize.query(
      "SELECT column_name FROM information_schema.columns WHERE table_schema = 'public' AND table_name = 'alarm_execution'"
    );
    known = new Set(rows.map((r) => r.column_name));
  } catch (e) {
    known = new Set();
  }
  checkedAt = Date.now();
  return known;
}

/** Cambia el estado de entrega de uno o varios envíos (por id). Nunca lanza error. */
async function markEstado({ ids, estado, entregada = false, confirmada = false, via = null }) {
  try {
    if (!ids || !ids.length) return 0;
    const cols = await availableColumns();
    if (!cols.has("estado_entrega")) return 0;
    const sets = ["estado_entrega = :estado"];
    const repl = { estado };
    if (entregada && cols.has("entregada_at")) sets.push("entregada_at = now()");
    if (confirmada && cols.has("confirmada_at")) sets.push("confirmada_at = now()");
    if (via && cols.has("confirmada_via")) { sets.push("confirmada_via = :via"); repl.via = String(via).slice(0, 10); }
    for (let i = 0; i < ids.length; i += 1000) {
      await db.sequelize.query(`UPDATE public.alarm_execution SET ${sets.join(", ")} WHERE id IN (:ids)`, {
        replacements: { ...repl, ids: ids.slice(i, i + 1000) },
      });
    }
    return ids.length;
  } catch (e) {
    console.error("⚠️ No se pudo guardar estado_entrega (se ignora):", e.message);
    known = null; // se vuelve a comprobar la estructura en el siguiente intento
    return 0;
  }
}

module.exports = { markEstado, availableColumns };
