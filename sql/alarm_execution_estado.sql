-- =============================================================================
--  OPCIONAL - Estado de entrega de los recordatorios en alarm_execution
--  Todas las columnas aceptan NULL: no cambia nada de lo que ya funciona, el backend las usa solo si existen
--  (se detectan al arrancar). Ejecutar en una ventana tranquila; es instantáneo (columnas sin valor por defecto).
--  Las horas (entregada_at, confirmada_at) se guardan en HORA DE LIMA (columnas timestamp sin zona).
--  Revertir:  ALTER TABLE public.alarm_execution DROP COLUMN estado_entrega, DROP COLUMN entregada_at,
--             DROP COLUMN confirmada_at, DROP COLUMN confirmada_via;
-- =============================================================================
ALTER TABLE public.alarm_execution
  ADD COLUMN IF NOT EXISTS estado_entrega  varchar(20),   -- enviada | entregada_expo | confirmada_app | error | token_invalido
  ADD COLUMN IF NOT EXISTS entregada_at    timestamp,     -- Expo confirmó la entrega            (HORA DE LIMA)
  ADD COLUMN IF NOT EXISTS confirmada_at   timestamp,     -- la app confirmó que la recibió / la abrió (HORA DE LIMA)
  ADD COLUMN IF NOT EXISTS confirmada_via  varchar(10);   -- recv | tray | tap

-- Si ya habías ejecutado la versión anterior de este script (columnas timestamptz, que los clientes SQL muestran en UTC),
-- esto las pasa a HORA DE LIMA conservando lo ya guardado (04:23 UTC => 23:23 Lima del día anterior). Es seguro repetirlo.
DO $$
BEGIN
  IF (SELECT data_type FROM information_schema.columns WHERE table_schema = 'public' AND table_name = 'alarm_execution' AND column_name = 'entregada_at') = 'timestamp with time zone' THEN
    ALTER TABLE public.alarm_execution ALTER COLUMN entregada_at TYPE timestamp USING entregada_at AT TIME ZONE 'America/Lima';
  END IF;
  IF (SELECT data_type FROM information_schema.columns WHERE table_schema = 'public' AND table_name = 'alarm_execution' AND column_name = 'confirmada_at') = 'timestamp with time zone' THEN
    ALTER TABLE public.alarm_execution ALTER COLUMN confirmada_at TYPE timestamp USING confirmada_at AT TIME ZONE 'America/Lima';
  END IF;
END $$;

-- =============================================================================
--  OPCIONAL - Índices que mantienen liviano el barrido de recordatorios (cada minuto).
--  Se crean sin bloquear las escrituras (CONCURRENTLY; ejecutar cada uno por separado, fuera de una transacción).
--  No cambian ninguna tabla ni columna.
-- =============================================================================
-- Tomas registradas hoy por usuaria (el barrido filtra por fecha):
-- CREATE INDEX CONCURRENTLY IF NOT EXISTS idx_suple_fecha_iduser ON public.t_05_registro_suplementos (fecha, iduser);
-- Envíos de hoy:
-- CREATE INDEX CONCURRENTLY IF NOT EXISTS idx_alarm_exec_fecha ON public.alarm_execution (fecha, user_id, idalar);

-- Consulta de ejemplo: ¿llegaron/se vieron los recordatorios de hoy?
-- SELECT idalar, estado_entrega, count(*) FROM public.alarm_execution WHERE fecha = current_date GROUP BY 1, 2 ORDER BY 1, 2;
