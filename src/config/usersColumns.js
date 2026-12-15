// config/usersColumns.js
// -----------------------------------------------------------------------------
// Registro ampliado de la gestante: columnas NUEVAS de public.users (todas aceptan NULL).
// Solo AGREGA columnas que falten (ADD COLUMN IF NOT EXISTS): nunca borra ni modifica datos existentes y no bloquea la tabla
// (en PostgreSQL agregar una columna NULL sin valor por defecto es instantáneo). Equivale al script sql/users_registro_ampliado.sql.
// Nunca lanza error: si algo falla se registra y el servidor sigue arrancando (las columnas se pueden crear con el script SQL).
// -----------------------------------------------------------------------------
const COLUMNS = [
  ["nrotelef", "varchar(100)"],
  ["fecnaci", "varchar(10)"],
  ["nivelestudio", "integer"],
  ["trabaja", "integer"],
  ["ccdd", "varchar(2)"],
  ["ccpp", "varchar(2)"],
  ["ccdi", "varchar(2)"],
  ["anexo", "varchar(100)"],
  ["direcuser", "varchar(500)"],
  ["donde_vive", "integer"],
  ["nombre_eess", "varchar(100)"],
  ["nro_emba", "integer"],
  ["nro_hijovivos", "integer"],
  ["emba_deseado", "integer"],
  ["tiene_pareja", "integer"],
  ["nrosem_primer_controlgesta", "integer"],
  ["descrip_suple", "varchar(200)"],
  ["compro_suple", "integer"],
  ["nomb_suple_compro", "varchar(100)"],
];

async function ensureUsersColumns(sequelize) {
  try {
    const [exists] = await sequelize.query("SELECT to_regclass('public.users') AS t");
    if (!exists || !exists[0] || !exists[0].t) return false; // la tabla aún no existe: sync() la creará con el modelo
    const sql = `ALTER TABLE public.users ${COLUMNS.map(([c, t]) => `ADD COLUMN IF NOT EXISTS ${c} ${t}`).join(", ")}`;
    await sequelize.query(sql);
    return true;
  } catch (e) {
    console.error("⚠️ No se pudieron verificar las columnas nuevas de users (ejecute sql/users_registro_ampliado.sql):", e.message);
    return false;
  }
}

module.exports = ensureUsersColumns;
module.exports.COLUMNS = COLUMNS;
