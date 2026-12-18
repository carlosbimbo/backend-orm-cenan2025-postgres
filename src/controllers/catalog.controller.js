// controllers/catalog.controller.js
// Catálogos de contenido para la app móvil (solo lectura). Ver services/catalog.service.js
const catalogService = require("../services/catalog.service");

/** GET /catalogos/versiones -> { ok:true, versiones: { t_lect_semanas:{version,total}, ... } } */
exports.getVersiones = async (req, res) => {
  try {
    const versiones = await catalogService.obtenerVersiones();
    res.set("Cache-Control", "no-store");
    return res.json({ ok: true, versiones });
  } catch (error) {
    console.error("❌ Error en /catalogos/versiones:", error);
    return res.status(500).json({ ok: false, error: "Error interno" });
  }
};

/**
 * GET /catalogos/:tabla?v=<version que ya tiene la app>
 *   -> { ok:true, unchanged:true, version }                      si la app ya tiene la última versión
 *   -> { ok:true, tabla, pk, version, total, columnas, rows[] }  si cambió
 */
exports.getCatalogo = async (req, res) => {
  try {
    const nombre = String(req.params.tabla || "").toLowerCase();
    const cat = await catalogService.obtenerCatalogo(nombre);
    if (!cat) return res.status(404).json({ ok: false, error: "Catálogo no disponible" });

    res.set("Cache-Control", "no-store");
    if (req.query.v && String(req.query.v) === cat.version) {
      return res.json({ ok: true, unchanged: true, version: cat.version });
    }
    return res.json({ ok: true, ...cat });
  } catch (error) {
    console.error("❌ Error en /catalogos/:tabla:", error);
    return res.status(500).json({ ok: false, error: "Error interno" });
  }
};
