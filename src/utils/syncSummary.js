// utils/syncSummary.js
// Los endpoints de sincronización procesan un arreglo de registros y responden 200 aunque algún registro
// falle (el error queda dentro de cada elemento). Este resumen permite que la app sepa CUÁNTOS se
// guardaron realmente y cuáles no, para no darlos por sincronizados.
function summarize(results) {
  const arr = Array.isArray(results) ? results : [];
  const errors = arr.filter((r) => r && r.error).map((r) => String(r.error).slice(0, 200));
  return { total: arr.length, failed: errors.length, errors: errors.slice(0, 10) };
}
module.exports = { summarize };
