BEGIN;

ALTER TABLE public.product ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS lab10_public_read_active_products ON public.product;
DROP POLICY IF EXISTS lab10_restrict_active_products ON public.product;
DROP POLICY IF EXISTS lab10_restrict_product_inserts ON public.product;
DROP POLICY IF EXISTS lab10_restrict_product_updates ON public.product;
DROP POLICY IF EXISTS lab10_restrict_product_deletes ON public.product;
CREATE POLICY lab10_public_read_active_products
  ON public.product
  FOR SELECT
  TO anon, authenticated
  USING (is_active IS TRUE);
CREATE POLICY lab10_restrict_active_products
  ON public.product
  AS RESTRICTIVE
  FOR SELECT
  TO public
  USING (is_active IS TRUE);
CREATE POLICY lab10_restrict_product_inserts
  ON public.product
  AS RESTRICTIVE
  FOR INSERT
  TO public
  WITH CHECK (false);
CREATE POLICY lab10_restrict_product_updates
  ON public.product
  AS RESTRICTIVE
  FOR UPDATE
  TO public
  USING (false)
  WITH CHECK (false);
CREATE POLICY lab10_restrict_product_deletes
  ON public.product
  AS RESTRICTIVE
  FOR DELETE
  TO public
  USING (false);

ALTER TABLE public.category ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS lab10_public_read_categories ON public.category;
DROP POLICY IF EXISTS lab10_restrict_category_reads ON public.category;
DROP POLICY IF EXISTS lab10_restrict_category_inserts ON public.category;
DROP POLICY IF EXISTS lab10_restrict_category_updates ON public.category;
DROP POLICY IF EXISTS lab10_restrict_category_deletes ON public.category;
CREATE POLICY lab10_public_read_categories
  ON public.category
  FOR SELECT
  TO anon, authenticated
  USING (true);
CREATE POLICY lab10_restrict_category_reads
  ON public.category
  AS RESTRICTIVE
  FOR SELECT
  TO public
  USING (true);
CREATE POLICY lab10_restrict_category_inserts
  ON public.category
  AS RESTRICTIVE
  FOR INSERT
  TO public
  WITH CHECK (false);
CREATE POLICY lab10_restrict_category_updates
  ON public.category
  AS RESTRICTIVE
  FOR UPDATE
  TO public
  USING (false)
  WITH CHECK (false);
CREATE POLICY lab10_restrict_category_deletes
  ON public.category
  AS RESTRICTIVE
  FOR DELETE
  TO public
  USING (false);

ALTER TABLE public.customer_order ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS lab10_read_own_orders ON public.customer_order;
DROP POLICY IF EXISTS lab10_restrict_order_reads ON public.customer_order;
DROP POLICY IF EXISTS lab10_restrict_order_inserts ON public.customer_order;
DROP POLICY IF EXISTS lab10_restrict_order_updates ON public.customer_order;
DROP POLICY IF EXISTS lab10_restrict_order_deletes ON public.customer_order;
CREATE POLICY lab10_read_own_orders
  ON public.customer_order
  FOR SELECT
  TO authenticated
  USING ((SELECT auth.uid()) = auth_user_id);
CREATE POLICY lab10_restrict_order_reads
  ON public.customer_order
  AS RESTRICTIVE
  FOR SELECT
  TO public
  USING ((SELECT auth.uid()) = auth_user_id);
CREATE POLICY lab10_restrict_order_inserts
  ON public.customer_order
  AS RESTRICTIVE
  FOR INSERT
  TO public
  WITH CHECK (false);
CREATE POLICY lab10_restrict_order_updates
  ON public.customer_order
  AS RESTRICTIVE
  FOR UPDATE
  TO public
  USING (false)
  WITH CHECK (false);
CREATE POLICY lab10_restrict_order_deletes
  ON public.customer_order
  AS RESTRICTIVE
  FOR DELETE
  TO public
  USING (false);

ALTER TABLE public.order_item ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS lab10_read_own_order_items ON public.order_item;
DROP POLICY IF EXISTS lab10_restrict_order_item_reads ON public.order_item;
DROP POLICY IF EXISTS lab10_restrict_order_item_inserts ON public.order_item;
DROP POLICY IF EXISTS lab10_restrict_order_item_updates ON public.order_item;
DROP POLICY IF EXISTS lab10_restrict_order_item_deletes ON public.order_item;
CREATE POLICY lab10_read_own_order_items
  ON public.order_item
  FOR SELECT
  TO authenticated
  USING (
    EXISTS (
      SELECT 1
      FROM public.customer_order AS customer_order
      WHERE customer_order.order_id = order_item.order_id
        AND customer_order.auth_user_id = (SELECT auth.uid())
    )
  );
CREATE POLICY lab10_restrict_order_item_reads
  ON public.order_item
  AS RESTRICTIVE
  FOR SELECT
  TO public
  USING (
    EXISTS (
      SELECT 1
      FROM public.customer_order AS customer_order
      WHERE customer_order.order_id = order_item.order_id
        AND customer_order.auth_user_id = (SELECT auth.uid())
    )
  );
CREATE POLICY lab10_restrict_order_item_inserts
  ON public.order_item
  AS RESTRICTIVE
  FOR INSERT
  TO public
  WITH CHECK (false);
CREATE POLICY lab10_restrict_order_item_updates
  ON public.order_item
  AS RESTRICTIVE
  FOR UPDATE
  TO public
  USING (false)
  WITH CHECK (false);
CREATE POLICY lab10_restrict_order_item_deletes
  ON public.order_item
  AS RESTRICTIVE
  FOR DELETE
  TO public
  USING (false);

CREATE OR REPLACE FUNCTION public.place_order(
  p_shipping_name text,
  p_shipping_address text,
  p_shipping_phone text,
  p_items jsonb
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = pg_catalog, public
AS $function$
DECLARE
  v_user_id uuid := auth.uid();
  v_order_id public.customer_order.order_id%TYPE;
  v_product_id public.product.product_id%TYPE;
  v_price numeric;
  v_stock numeric;
  v_quantity integer;
  v_total numeric := 0;
  v_item jsonb;
BEGIN
  IF v_user_id IS NULL THEN
    RAISE EXCEPTION 'Authentication is required to place an order.';
  END IF;

  IF p_shipping_name IS NULL
    OR char_length(btrim(p_shipping_name)) NOT BETWEEN 1 AND 100
  THEN
    RAISE EXCEPTION 'Name must be between 1 and 100 characters.';
  END IF;
  IF p_shipping_address IS NULL
    OR char_length(btrim(p_shipping_address)) NOT BETWEEN 5 AND 500
  THEN
    RAISE EXCEPTION 'Address must be between 5 and 500 characters.';
  END IF;
  IF p_shipping_phone IS NULL
    OR btrim(p_shipping_phone) !~ '^[0-9+ ]{7,15}$'
  THEN
    RAISE EXCEPTION 'Enter a valid phone number.';
  END IF;
  IF p_items IS NULL OR jsonb_typeof(p_items) IS DISTINCT FROM 'array' THEN
    RAISE EXCEPTION 'Order items must be an array.';
  END IF;
  IF jsonb_array_length(p_items) NOT BETWEEN 1 AND 50 THEN
    RAISE EXCEPTION 'An order must contain between 1 and 50 items.';
  END IF;

  INSERT INTO public.customer_order (
    auth_user_id,
    shipping_name,
    shipping_address,
    shipping_phone,
    total,
    status
  )
  VALUES (
    v_user_id,
    btrim(p_shipping_name),
    btrim(p_shipping_address),
    btrim(p_shipping_phone),
    0,
    'Pending'
  )
  RETURNING order_id INTO v_order_id;

  FOR v_item IN
    SELECT value
    FROM jsonb_array_elements(p_items) AS items(value)
  LOOP
    IF jsonb_typeof(v_item) IS DISTINCT FROM 'object'
      OR jsonb_typeof(v_item -> 'product_id') IS DISTINCT FROM 'number'
      OR jsonb_typeof(v_item -> 'quantity') IS DISTINCT FROM 'number'
      OR (v_item ->> 'product_id') !~ '^[0-9]+$'
      OR (v_item ->> 'quantity') !~ '^[1-9][0-9]{0,1}$'
    THEN
      RAISE EXCEPTION 'Order contains invalid product or quantity values.';
    END IF;

    v_quantity := (v_item ->> 'quantity')::integer;

    SELECT product.product_id, product.price, product.stock
    INTO v_product_id, v_price, v_stock
    FROM public.product AS product
    WHERE product.product_id::text = (v_item ->> 'product_id')
      AND product.is_active IS TRUE
    FOR UPDATE;

    IF NOT FOUND THEN
      RAISE EXCEPTION 'One or more products are unavailable.';
    END IF;
    IF COALESCE(v_stock, 0) < v_quantity THEN
      RAISE EXCEPTION 'There is not enough stock for one or more products.';
    END IF;

    UPDATE public.product AS product
    SET stock = product.stock - v_quantity
    WHERE product.product_id = v_product_id;

    INSERT INTO public.order_item (order_id, product_id, quantity, price)
    VALUES (v_order_id, v_product_id, v_quantity, v_price);

    v_total := v_total + (v_price * v_quantity);
  END LOOP;

  UPDATE public.customer_order
  SET total = v_total
  WHERE order_id = v_order_id;

  RETURN jsonb_build_object('order_id', v_order_id);
END;
$function$;

REVOKE ALL ON FUNCTION public.place_order(text, text, text, jsonb) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.place_order(text, text, text, jsonb) TO authenticated;

COMMIT;
