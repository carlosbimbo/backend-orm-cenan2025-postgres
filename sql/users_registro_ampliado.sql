-- =============================================================================
-- Registro ampliado de la gestante: columnas NUEVAS en public.users
-- Ejecutar UNA VEZ en la base de datos de PostgreSQL (Node.js y .NET usan la misma estructura).
-- Es seguro repetirlo: usa IF NOT EXISTS y solo AGREGA columnas que aceptan NULL.
-- NO borra ni modifica ningún dato. Las usuarias ya registradas quedan con estos datos en NULL.
-- (El backend Node.js también las crea solo al arrancar; este script es para el backend .NET / ejecución manual.)
-- =============================================================================
ALTER TABLE public.users
  ADD COLUMN IF NOT EXISTS nrotelef                   varchar(100),  -- Número telefónico
  ADD COLUMN IF NOT EXISTS fecnaci                    varchar(10),   -- Fecha de nacimiento (AAAA-MM-DD)
  ADD COLUMN IF NOT EXISTS nivelestudio               integer,       -- 1 Analfabeta, 2 Inicial, 3 Primaria, 4 Secundaria, 5 Técnico, 6 Superior, 7 Maestría, 8 Doctorado
  ADD COLUMN IF NOT EXISTS trabaja                    integer,       -- 1 Sí, 2 No
  ADD COLUMN IF NOT EXISTS ccdd                       varchar(2),    -- Código de departamento
  ADD COLUMN IF NOT EXISTS ccpp                       varchar(2),    -- Código de provincia
  ADD COLUMN IF NOT EXISTS ccdi                       varchar(2),    -- Código de distrito
  ADD COLUMN IF NOT EXISTS anexo                      varchar(100),  -- Anexo
  ADD COLUMN IF NOT EXISTS direcuser                  varchar(500),  -- Dirección
  ADD COLUMN IF NOT EXISTS donde_vive                 integer,       -- 1 Propia, 2 Alquilada
  ADD COLUMN IF NOT EXISTS nombre_eess                varchar(100),  -- Establecimiento de salud (nombre)
  ADD COLUMN IF NOT EXISTS nro_emba                   integer,       -- Embarazos que ha tenido incluyendo este
  ADD COLUMN IF NOT EXISTS nro_hijovivos              integer,       -- Hijos vivos
  ADD COLUMN IF NOT EXISTS emba_deseado               integer,       -- 1 Deseado, 2 No deseado
  ADD COLUMN IF NOT EXISTS tiene_pareja               integer,       -- 1 Sí, 2 No
  ADD COLUMN IF NOT EXISTS nrosem_primer_controlgesta integer,       -- Semana gestacional del primer control prenatal
  ADD COLUMN IF NOT EXISTS descrip_suple              varchar(200),  -- Suplemento de hierro que recibió
  ADD COLUMN IF NOT EXISTS compro_suple               integer,       -- 1 Sí, 2 No
  ADD COLUMN IF NOT EXISTS nomb_suple_compro          varchar(100);  -- Nombre del suplemento que compró

-- Verificación (debe devolver 19 filas)
-- SELECT column_name, data_type, character_maximum_length FROM information_schema.columns
--  WHERE table_schema = 'public' AND table_name = 'users'
--    AND column_name IN ('nrotelef','fecnaci','nivelestudio','trabaja','ccdd','ccpp','ccdi','anexo','direcuser','donde_vive',
--                        'nombre_eess','nro_emba','nro_hijovivos','emba_deseado','tiene_pareja','nrosem_primer_controlgesta',
--                        'descrip_suple','compro_suple','nomb_suple_compro')
--  ORDER BY column_name;
