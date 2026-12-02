-- Datos de la clienta que la operadora anota en el alta.
-- El DNI deja de usarse en la búsqueda y en la ficha, pero la columna queda:
-- no se borra lo que ya estaba cargado.
-- Cumpleaños es día y mes, sin año.

ALTER TABLE clientes
  ADD COLUMN barrio text NULL,
  ADD COLUMN cumple_dia smallint NULL,
  ADD COLUMN cumple_mes smallint NULL,
  ADD COLUMN tipo_piel text NULL,
  ADD COLUMN email text NULL;

ALTER TABLE clientes
  ADD CONSTRAINT clientes_cumple_chk CHECK (
    (cumple_dia IS NULL AND cumple_mes IS NULL)
    OR (
      cumple_mes BETWEEN 1 AND 12
      AND cumple_dia BETWEEN 1 AND (
        CASE cumple_mes
          WHEN 2 THEN 29
          WHEN 4 THEN 30
          WHEN 6 THEN 30
          WHEN 9 THEN 30
          WHEN 11 THEN 30
          ELSE 31
        END
      )
    )
  );

ALTER TABLE clientes
  ADD CONSTRAINT clientes_barrio_len CHECK (barrio IS NULL OR char_length(btrim(barrio)) BETWEEN 1 AND 80),
  ADD CONSTRAINT clientes_tipo_piel_len CHECK (tipo_piel IS NULL OR char_length(btrim(tipo_piel)) BETWEEN 1 AND 40),
  ADD CONSTRAINT clientes_email_len CHECK (email IS NULL OR char_length(btrim(email)) BETWEEN 3 AND 120);

-- Misma firma que 007. Sin la rama de DNI: nombre (índice GIN) y teléfono.
CREATE OR REPLACE FUNCTION buscar_clientas(p_parcial text, p_limite integer DEFAULT 10)
RETURNS SETOF clientes
LANGUAGE plpgsql
STABLE
SECURITY INVOKER
SET search_path = public, extensions
SET plan_cache_mode = force_custom_plan
AS $$
DECLARE
  v_literal text;
  v_pattern text;
BEGIN
  IF p_parcial IS NULL OR btrim(p_parcial) = '' OR p_limite IS NULL OR p_limite <= 0 THEN
    RETURN;
  END IF;

  v_literal := regexp_replace(btrim(p_parcial), '[%_\\]', '', 'g');
  IF v_literal = '' THEN
    RETURN;
  END IF;

  v_pattern := '%' || lower(f_unaccent(v_literal)) || '%';

  RETURN QUERY
  SELECT e.*
  FROM (
    SELECT c.*
    FROM clientes c
    WHERE lower(f_unaccent(c.nombre)) LIKE v_pattern
    UNION
    SELECT c.*
    FROM clientes c
    WHERE c.telefono ILIKE v_pattern
  ) e
  ORDER BY e.nombre
  LIMIT p_limite;
END;
$$;
