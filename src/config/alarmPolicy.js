// config/alarmPolicy.js
// -----------------------------------------------------------------------------
// Política de envío de los recordatorios (los horarios, mensajes y canales siguen en alarmTimes.js, SIN cambios).
// Todos los valores se pueden ajustar con variables de entorno sin tocar el código.
// -----------------------------------------------------------------------------
const num = (v, d) => (Number.isFinite(Number(v)) && Number(v) > 0 ? Number(v) : d);

module.exports = {
  // Máximo de envíos por usuaria, alarma y día (igual que antes: 1 intento + 3 reintentos).
  MAX_ATTEMPTS: num(process.env.ALARM_MAX_ATTEMPTS, 4),

  // Frecuencia con que corre el barrido. Antes cada 2 min; cada minuto reduce el desfase a la mitad.
  CRON_EXPR: process.env.ALARM_CRON || "* * * * *",

  // Un reintento solo se envía si el intento anterior NO quedó confirmado y pasaron al menos estos minutos.
  RETRY_GAP_MIN: num(process.env.ALARM_RETRY_GAP_MIN, 3),

  // Tiempo que se espera el "recibo" de Expo de un envío antes de darlo por no confirmado.
  RECEIPT_WAIT_MIN: num(process.env.ALARM_RECEIPT_WAIT_MIN, 6),

  // true: cuando Expo confirma la entrega (recibo "ok") o la app avisa que la recibió/abrió, YA NO se reenvía.
  // false: solo la confirmación de la app detiene los reintentos (más reintentos, más riesgo de repetidos).
  STOP_ON_RECEIPT_OK: process.env.ALARM_STOP_ON_RECEIPT_OK !== "false",

  // Un recordatorio se envía solo dentro de esta ventana tras su hora (evita avisos tardíos, p. ej. si el
  // servidor estuvo caído). El agradecimiento (idalar 3) puede enviarse hasta el final del día.
  WINDOW_MIN: { default: num(process.env.ALARM_WINDOW_MIN, 120), 3: 1439 },

  // Vigencia del mensaje en los servidores de Google/Expo: si el celular está apagado o sin datos, el
  // recordatorio caduca en vez de llegar horas después (junto con los reintentos).
  TTL_SEC: { default: num(process.env.ALARM_TTL_MIN, 20) * 60, 3: 120 * 60 },

  // Las listas de usuarias con token y de hemoglobina cambian poco: se reutilizan este tiempo entre barridos
  // (menos lecturas de toda la tabla). Un token nuevo se aprovecha como máximo con este retraso. 0 = sin caché.
  USERS_CACHE_SEC: Number.isFinite(Number(process.env.ALARM_USERS_CACHE_SEC)) && process.env.ALARM_USERS_CACHE_SEC !== undefined && process.env.ALARM_USERS_CACHE_SEC !== "" ? Number(process.env.ALARM_USERS_CACHE_SEC) : 60,

  // Un barrido que tarde más que esto se registra como advertencia (señal de que la base de datos está lenta).
  SLOW_SWEEP_MS: num(process.env.ALARM_SLOW_SWEEP_MS, 20000),

  // Tamaño de cada petición a Expo (máximo permitido: 100).
  CHUNK: 100,

  windowMin(idalar) { return this.WINDOW_MIN[idalar] ?? this.WINDOW_MIN.default; },
  ttlSec(idalar) { return this.TTL_SEC[idalar] ?? this.TTL_SEC.default; },
};
