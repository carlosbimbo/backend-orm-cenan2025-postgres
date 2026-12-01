const { processAlarms, ackAlarms } = require("../services/alarm.service");

const runAlarmManually = async (req, res) => {
  try {
    await processAlarms();
    return res.status(200).json({
      status: "OK",
      message: "Alarmas procesadas correctamente",
    });
  } catch (error) {
    console.error("❌ Error alarm controller:", error);
    return res.status(500).json({
      status: "ERROR",
      message: "Error procesando alarmas",
    });
  }
};

/**
 * La app avisa que la usuaria recibió/abrió la notificación de un recordatorio: se detienen sus reintentos de hoy.
 * Body: { idalar, fecha? }  o  { acks: [{ idalar, fecha? }, ...] }
 */
const ackAlarm = async (req, res) => {
  try {
    const userId = req.userid;
    if (!userId) return res.status(401).json({ error: "UNAUTHORIZED" });
    const body = req.body || {};
    const items = Array.isArray(body.acks) ? body.acks : body.idalar != null ? [{ idalar: body.idalar, fecha: body.fecha, via: body.via }] : [];
    const updated = await ackAlarms(userId, items);
    return res.status(200).json({ status: "OK", updated });
  } catch (error) {
    console.error("❌ Error alarm ack:", error);
    return res.status(500).json({ status: "ERROR" });
  }
};

module.exports = { runAlarmManually, ackAlarm };
