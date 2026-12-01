// pushNotification.service.js

const axios = require("axios");

async function sendPush({ token, alarm }) {

  if (!token) {
    return {
      error: "Token nulo"
    };
  }

  try {

    const payload = {
      to: token,

      title: "💧👶 GestApp te recuerda",

      body: alarm.message,

      // IMPORTANTE:
      // Tiene que coincidir exactamente con el
      // Notification Channel creado en Android.
      channelId: alarm.channelId,

      // Alta prioridad para Android.
      priority: "high",

      data: {
        idalar: String(alarm.idalar)
      }
    };

    console.log(
      "======================================"
    );

    console.log(
      "📤 ENVIANDO PUSH"
    );

    console.log(
      JSON.stringify(payload, null, 2)
    );

    console.log(
      "======================================"
    );


    const response = await axios.post(

      "https://exp.host/--/api/v2/push/send",

      payload,

      {
        headers: {
          Accept: "application/json",
          "Accept-encoding": "gzip, deflate",
          "Content-Type": "application/json"
        }
      }
    );


    console.log(
      "📥 RESPUESTA EXPO:"
    );

    console.log(
      JSON.stringify(
        response.data,
        null,
        2
      )
    );


    return response.data;

  } catch (error) {

    console.error(
      "❌ ERROR ENVIANDO PUSH:"
    );

    console.error(
      error.message
    );

    if (error.response) {

      console.error(
        "❌ Respuesta servidor:",
        JSON.stringify(
          error.response.data,
          null,
          2
        )
      );

      return error.response.data;
    }

    return {
      error: error.message
    };
  }
}


// -----------------------------------------------------------------------------
// Envío por LOTES (hasta 100 mensajes por petición) y recibos de entrega de Expo.
// sendPush() de arriba se conserva sin cambios por compatibilidad.
// -----------------------------------------------------------------------------
const EXPO_SEND_URL = "https://exp.host/--/api/v2/push/send";
const EXPO_RECEIPTS_URL = "https://exp.host/--/api/v2/push/getReceipts";

function expoHeaders() {
  const h = { Accept: "application/json", "Accept-encoding": "gzip, deflate", "Content-Type": "application/json" };
  // Solo si la cuenta de Expo tiene activada la seguridad reforzada
  if (process.env.EXPO_ACCESS_TOKEN) h.Authorization = `Bearer ${process.env.EXPO_ACCESS_TOKEN}`;
  return h;
}

/** Mismo mensaje, título, texto, canal y prioridad de siempre; agrega vigencia (ttl) y datos para confirmar. */
function buildMessage({ token, alarm, fecha, ttlSec }) {
  return {
    to: token,
    title: "💧👶 GestApp te recuerda",
    body: alarm.message,
    // Debe coincidir exactamente con el canal creado en Android (no se modifica)
    channelId: alarm.channelId,
    priority: "high",
    ttl: ttlSec,
    data: { idalar: String(alarm.idalar), fecha, src: "srv" },
  };
}

/** Devuelve { ok:true, tickets:[...] } (un ticket por mensaje, en el mismo orden) o { ok:false, error }. */
async function sendPushBatch(messages) {
  try {
    const response = await axios.post(EXPO_SEND_URL, messages, { headers: expoHeaders(), timeout: 25000 });
    const tickets = response.data && response.data.data;
    if (!Array.isArray(tickets) || tickets.length !== messages.length) {
      return { ok: false, error: "respuesta inesperada de Expo" };
    }
    return { ok: true, tickets };
  } catch (error) {
    return { ok: false, error: error.message, status: error.response && error.response.status };
  }
}

/** Recibos de entrega: { [ticketId]: { status: "ok" | "error", details? } } o null si no se pudo consultar. */
async function getPushReceipts(ids) {
  try {
    const response = await axios.post(EXPO_RECEIPTS_URL, { ids }, { headers: expoHeaders(), timeout: 25000 });
    return (response.data && response.data.data) || {};
  } catch (error) {
    console.error("⚠️ No se pudieron consultar recibos de Expo:", error.message);
    return null;
  }
}

module.exports = {
  sendPush,
  sendPushBatch,
  getPushReceipts,
  buildMessage
};
