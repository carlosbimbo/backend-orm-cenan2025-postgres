// services/catalog.service.js
// -----------------------------------------------------------------------------
// Catálogos de CONTENIDO de la app móvil (videos, consejos, recetas...) que mantiene OTRO sistema (web de monitoreo)
// directamente en PostgreSQL (esquema public). La app móvil los descarga para tenerlos siempre actualizados en su
// SQLite local; si no hay internet la app sigue mostrando lo que ya tiene guardado.
//
//   * Solo LECTURA: este servicio nunca modifica estas tablas.
//   * Solo tablas de la lista blanca CATALOGOS (el nombre jamás se arma con datos del cliente).
//   * "version" = huella MD5 del contenido completo: la app pregunta primero por las versiones (respuesta mínima) y solo
//     descarga una tabla cuando su versión cambió.
//   * Caché en memoria de CACHE_MS: miles de celulares consultando cada 3 minutos no golpean la base de datos.
//   * Se usa SELECT *: si el otro sistema agrega o cambia columnas, el servidor no necesita modificarse.
// -----------------------------------------------------------------------------
const crypto = require("crypto");
const { QueryTypes } = require("sequelize");
const db = require("../config/db");

// Para agregar otra tabla de contenido solo hay que agregar una línea aquí (y en la lista de la app: Apps/Services/catalogSync.js)
const CATALOGOS = {
  t_lect_semanas: { tabla: "public.t_lect_semanas", pk: "nro_semana" },
  t_lect_ruleta_menu: { tabla: "public.t_lect_ruleta_menu", pk: "idmenu" },
};

const CACHE_MS = 60 * 1000;
const cache = new Map(); // nombre -> { at, data }
const loading = new Map(); // nombre -> Promise (evita consultas simultáneas duplicadas)

async function cargar(nombre) {
  const cfg = CATALOGOS[nombre];
  const rows = await db.sequelize.query(`SELECT * FROM ${cfg.tabla} ORDER BY ${cfg.pk}`, { type: QueryTypes.SELECT });
  const json = JSON.stringify(rows);
  const version = crypto.createHash("md5").update(json).digest("hex").slice(0, 16);
  return { tabla: nombre, pk: cfg.pk, version, total: rows.length, columnas: rows.length ? Object.keys(rows[0]) : [], rows };
}

/** Devuelve { tabla, pk, version, total, columnas, rows } o null si la tabla no está permitida. */
async function obtenerCatalogo(nombre) {
  if (!Object.prototype.hasOwnProperty.call(CATALOGOS, nombre)) return null;
  const hit = cache.get(nombre);
  if (hit && Date.now() - hit.at < CACHE_MS) return hit.data;
  if (loading.has(nombre)) return loading.get(nombre);

  const p = cargar(nombre)
    .then((data) => { cache.set(nombre, { at: Date.now(), data }); return data; })
    .finally(() => loading.delete(nombre));
  loading.set(nombre, p);
  return p;
}

/** { nombre: { version, total } } de todas las tablas. Si alguna falla, se omite (la app conserva lo local). */
async function obtenerVersiones() {
  const out = {};
  for (const nombre of Object.keys(CATALOGOS)) {
    try {
      const c = await obtenerCatalogo(nombre);
      out[nombre] = { version: c.version, total: c.total };
    } catch (e) {
      console.error(`⚠️ Catálogo ${nombre} no disponible:`, e.message);
    }
  }
  return out;
}

module.exports = { obtenerCatalogo, obtenerVersiones, CATALOGOS };
