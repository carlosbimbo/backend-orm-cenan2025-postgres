// alarmCron.job.js
const cron = require("node-cron");
const { processAlarms } = require("../services/alarm.service");
const policy = require("../config/alarmPolicy");
const alarmTimes = require("../config/alarmTimes");
const { validateAlarmTimes } = require("../config/alarmTimesCheck");

// Al iniciar: verifica que horarios, mensajes y canales de alarmTimes.js estén bien formados (no los modifica)
const check = validateAlarmTimes(alarmTimes);
if (check.ok) console.log(`✔ alarmTimes.js correcto (${alarmTimes.length} recordatorios)`);
else console.error("❌ alarmTimes.js tiene problemas:\n - " + check.problems.join("\n - "));

console.log("⏱ Alarm Cron inicializado");

// Evitar ejecuciones paralelas
let isRunning = false;

cron.schedule(
  policy.CRON_EXPR, // Por omisión cada minuto (antes cada 2); se puede cambiar con la variable ALARM_CRON
  async () => {
    // Evitar ejecución simultánea
    if (isRunning) {
      console.log("⚠️ Cron ya está en ejecución, se omite...");
      return;
    }

    isRunning = true;
    const start = Date.now();

    try {
      console.log("⏱ CRON ejecutado:", new Date().toISOString());

      await processAlarms("CRON");

      const duration = Date.now() - start;
      console.log(`✅ Cron finalizado en ${duration} ms`);
    } catch (error) {
      console.error("❌ Error en Alarm Cron:", error);
    } finally {
      isRunning = false;
    }
  },
  {
    timezone: "America/Lima",
  }
);