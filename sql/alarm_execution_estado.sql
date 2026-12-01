-- =============================================================================
--  OPCIONAL - Estado de entrega de los recordatorios en alarm_execution
--  Todas las columnas aceptan NULL: no cambia nada de lo que ya funciona, el backend las usa solo si existen
--  (se detectan al arrancar). Ejecutar en una ventana tranquila; es instantáneo (columnas sin valor por defecto).
--  Revertir:  ALTER TABLE public.alarm_execution DROP COLUMN estado_entrega, DROP COLUMN entregada_at,
--             DROP COLUMN confirmada_at, DROP COLUMN confirmada_via;
-- =============================================================================
ALTER TABLE public.alarm_execution
  ADD COLUMN IF NOT EXISTS estado_entrega  varchar(20),   -- enviada | entregada_expo | confirmada_app | error | token_invalido
  ADD COLUMN IF NOT EXISTS entregada_at    timestamptz,   -- Expo confirmó la entrega
  ADD COLUMN IF NOT EXISTS confirmada_at   timestamptz,   -- la app confirmó que la recibió / la usuaria la abrió
  ADD COLUMN IF NOT EXISTS confirmada_via  varchar(10);   -- recv | tray | tap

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
