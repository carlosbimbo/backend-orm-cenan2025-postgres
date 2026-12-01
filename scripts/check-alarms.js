// Uso:  node scripts/check-alarms.js
// Muestra el calendario de recordatorios y verifica que alarmTimes.js esté bien formado
// (horas, canales que existen en la app, mensajes). Sale con código 1 si hay problemas.
const times = require("../src/config/alarmTimes");
const { validateAlarmTimes } = require("../src/config/alarmTimesCheck");
const policy = require("../src/config/alarmPolicy");

const pad = (n) => String(n).padStart(2, "0");
console.log("Calendario de recordatorios (hora de Lima):\n");
[...times].sort((a, b) => a.hour * 60 + a.minute - (b.hour * 60 + b.minute)).forEach((a) =>
  console.log(`  ${pad(a.hour)}:${pad(a.minute)}  idalar ${a.idalar}  ${a.channelId.padEnd(26)} ventana ${policy.windowMin(a.idalar)} min · ttl ${policy.ttlSec(a.idalar) / 60} min  "${a.message}"`)
);
const r = validateAlarmTimes(times);
console.log(r.ok ? "\n✔ alarmTimes.js correcto" : "\n✖ Problemas:\n  - " + r.problems.join("\n  - "));
process.exit(r.ok ? 0 : 1);
