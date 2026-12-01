// config/alarmTimesCheck.js
// -----------------------------------------------------------------------------
// Verifica que alarmTimes.js esté bien formado ANTES de que el cron lo use, para que un error de edición
// (hora inválida, canal mal escrito, idalar repetido, mensaje vacío) se detecte al iniciar y no en campo.
// Los canales permitidos son EXACTAMENTE los que crea la app (notificationSetup.jsx). NO modifica nada.
// -----------------------------------------------------------------------------
const APP_CHANNELS = ["gestapp_alerta_uno_v26", "gestapp_alerta_dos_v26", "gestapp_alerta_tres_v26"];

function validateAlarmTimes(list, channels = APP_CHANNELS) {
  const problems = [];
  if (!Array.isArray(list) || list.length === 0) return { ok: false, problems: ["alarmTimes.js está vacío"] };
  const seen = new Set();
  for (const a of list) {
    const tag = `idalar ${a && a.idalar}`;
    if (!a || !Number.isInteger(a.idalar) || a.idalar < 1) problems.push(`${tag}: idalar inválido`);
    else if (seen.has(a.idalar)) problems.push(`${tag}: idalar repetido`);
    else seen.add(a.idalar);
    if (!Number.isInteger(a.hour) || a.hour < 0 || a.hour > 23) problems.push(`${tag}: hora inválida (${a && a.hour})`);
    if (!Number.isInteger(a.minute) || a.minute < 0 || a.minute > 59) problems.push(`${tag}: minuto inválido (${a && a.minute})`);
    if (!a || typeof a.message !== "string" || !a.message.trim()) problems.push(`${tag}: mensaje vacío`);
    if (!a || !channels.includes(a.channelId)) problems.push(`${tag}: el canal "${a && a.channelId}" no existe en la app (permitidos: ${channels.join(", ")})`);
  }
  return { ok: problems.length === 0, problems };
}

module.exports = { validateAlarmTimes, APP_CHANNELS };
