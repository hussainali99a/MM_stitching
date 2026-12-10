BEGIN;

UPDATE public.shop_settings
SET default_cutting_days = 3
WHERE default_cutting_days IS DISTINCT FROM 3;

COMMIT;
