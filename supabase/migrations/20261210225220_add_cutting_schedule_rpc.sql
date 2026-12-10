BEGIN;

ALTER TABLE public.booking_items
  ADD COLUMN IF NOT EXISTS cutting_scheduled boolean NOT NULL DEFAULT true;

CREATE OR REPLACE FUNCTION public.update_cutting_schedule(
  p_shop_id uuid,
  p_booking_id uuid,
  p_scheduled boolean,
  p_cutting_date date
)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $function$
BEGIN
  IF (SELECT auth.uid()) IS NULL
     OR NOT (SELECT private.is_shop_member(p_shop_id)) THEN
    RAISE EXCEPTION 'You do not have permission to perform this operation'
      USING ERRCODE = '42501';
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM public.bookings b
    WHERE b.shop_id = p_shop_id AND b.id = p_booking_id
  ) THEN
    RAISE EXCEPTION 'Order was not found' USING ERRCODE = '23503';
  END IF;

  UPDATE public.bookings
  SET cutting_date = p_cutting_date
  WHERE shop_id = p_shop_id AND id = p_booking_id;

  UPDATE public.booking_items
  SET cutting_scheduled = p_scheduled
  WHERE shop_id = p_shop_id AND booking_id = p_booking_id;
END;
$function$;

REVOKE ALL ON FUNCTION public.update_cutting_schedule(uuid, uuid, boolean, date)
  FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.update_cutting_schedule(uuid, uuid, boolean, date)
  TO authenticated;

NOTIFY pgrst, 'reload schema';

COMMIT;
