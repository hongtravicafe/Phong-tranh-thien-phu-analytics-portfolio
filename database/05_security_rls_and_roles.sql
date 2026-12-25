-- ============================================================================
-- 05_security_rls_and_roles.sql
-- Bảo mật nhiều lớp & Least Privilege Roles:
--   Phần A: Áp dụng cho MỌI PostgreSQL 15+ (Supabase lẫn VPS Việt Nam)
--           -> Khóa schema private/analytics khỏi PUBLIC
--           -> Tạo role ai_analyst_readonly cho Read-Only SQL Query Router
--   Phần B: Tự động áp dụng RLS & Phân quyền 1 Owner + 2 Staff ngang hàng
--           khi chạy trên Supabase (tự bỏ qua an toàn nếu chạy Postgres thuần)
-- ============================================================================

BEGIN;

-- ============================================================================
-- PHẦN A: PHÂN QUYỀN POSTGRESQL CHUẨN (Supabase + VPS Việt Nam)
-- ============================================================================

-- 1. Thu hồi quyền mặc định của PUBLIC trên schema private & analytics
REVOKE ALL ON SCHEMA private FROM PUBLIC;
REVOKE ALL ON ALL TABLES IN SCHEMA private FROM PUBLIC;
REVOKE ALL ON ALL FUNCTIONS IN SCHEMA private FROM PUBLIC;

REVOKE ALL ON SCHEMA analytics FROM PUBLIC;
REVOKE ALL ON ALL TABLES IN SCHEMA analytics FROM PUBLIC;

-- 2. Tạo role read-only cho Read-Only SQL Query Router & sqlglot AST Guardrail
-- Lưu ý: Mặc định tạo NOLOGIN để không lưu mật khẩu yếu trong repo.
-- Khi kích hoạt kết nối PostgreSQL live, chạy lệnh sau để mở đăng nhập:
--   ALTER ROLE ai_analyst_readonly WITH LOGIN PASSWORD '<mat-khau-manh-ngau-nhien>';
DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'ai_analyst_readonly') THEN
    CREATE ROLE ai_analyst_readonly NOLOGIN;
  END IF;
END $$;

ALTER ROLE ai_analyst_readonly SET default_transaction_read_only = on;
ALTER ROLE ai_analyst_readonly SET statement_timeout = '5s';
ALTER ROLE ai_analyst_readonly SET search_path = analytics;

-- Chặn tuyệt đối quyền đọc/ghi của ai_analyst_readonly lên public.* (PII) và private.*
REVOKE ALL ON SCHEMA public FROM ai_analyst_readonly;
REVOKE ALL ON ALL TABLES IN SCHEMA public FROM ai_analyst_readonly;
REVOKE ALL ON SCHEMA private FROM ai_analyst_readonly;
REVOKE ALL ON ALL TABLES IN SCHEMA private FROM ai_analyst_readonly;
REVOKE ALL ON ALL FUNCTIONS IN SCHEMA private FROM ai_analyst_readonly;

-- Chỉ cấp duy nhất quyền SELECT trên schema analytics (Star Schema + Semantic Layer)
GRANT USAGE ON SCHEMA analytics TO ai_analyst_readonly;
GRANT SELECT ON ALL TABLES IN SCHEMA analytics TO ai_analyst_readonly;
ALTER DEFAULT PRIVILEGES IN SCHEMA analytics GRANT SELECT ON TABLES TO ai_analyst_readonly;

-- ============================================================================
-- PHẦN B: SUPABASE RLS & PHÂN QUYỀN 1 OWNER + 2 STAFF (Chạy có điều kiện)
-- Lưu ý: Dùng ENABLE ROW LEVEL SECURITY (không FORCE) để chủ sở hữu Views
-- analytics.* và service_role phía server hoạt động trơn tru.
-- ============================================================================

DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'authenticated')
     AND EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'anon') THEN

    -- 1. Khóa schema analytics & private khỏi anon/authenticated (chỉ service_role & ai_analyst_readonly đọc)
    EXECUTE 'REVOKE ALL ON SCHEMA private FROM anon, authenticated';
    EXECUTE 'REVOKE ALL ON SCHEMA analytics FROM anon, authenticated';
    IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'service_role') THEN
      EXECUTE 'GRANT USAGE ON SCHEMA analytics TO service_role';
      EXECUTE 'GRANT SELECT ON ALL TABLES IN SCHEMA analytics TO service_role';
    END IF;

    -- 2. Helper function tra cứu role admin hiện tại (cache 1 lần mỗi truy vấn)
    EXECUTE $fn_wrap$
      CREATE OR REPLACE FUNCTION private.current_admin_role()
      RETURNS text
      LANGUAGE sql
      STABLE
      SECURITY DEFINER
      SET search_path = ''
      AS $fn$
        SELECT role
        FROM public.admin_users
        WHERE auth_user_id = (SELECT auth.uid())
          AND is_active = true
        LIMIT 1;
      $fn$;
    $fn_wrap$;

    EXECUTE 'REVOKE EXECUTE ON FUNCTION private.current_admin_role() FROM PUBLIC, anon';
    EXECUTE 'GRANT EXECUTE ON FUNCTION private.current_admin_role() TO authenticated';

    -- 3. Bật RLS cho toàn bộ 12 bảng OLTP trong public
    EXECUTE 'ALTER TABLE public.store_settings ENABLE ROW LEVEL SECURITY';
    EXECUTE 'ALTER TABLE public.admin_users ENABLE ROW LEVEL SECURITY';
    EXECUTE 'ALTER TABLE public.customers ENABLE ROW LEVEL SECURITY';
    EXECUTE 'ALTER TABLE public.products ENABLE ROW LEVEL SECURITY';
    EXECUTE 'ALTER TABLE public.product_variants ENABLE ROW LEVEL SECURITY';
    EXECUTE 'ALTER TABLE public.orders ENABLE ROW LEVEL SECURITY';
    EXECUTE 'ALTER TABLE public.order_items ENABLE ROW LEVEL SECURITY';
    EXECUTE 'ALTER TABLE public.order_status_logs ENABLE ROW LEVEL SECURITY';
    EXECUTE 'ALTER TABLE public.payments ENABLE ROW LEVEL SECURITY';
    EXECUTE 'ALTER TABLE public.marketing_spend ENABLE ROW LEVEL SECURITY';
    EXECUTE 'ALTER TABLE public.web_events ENABLE ROW LEVEL SECURITY';
    EXECUTE 'ALTER TABLE public.pii_cleanup_logs ENABLE ROW LEVEL SECURITY';

    -- 4. Policy đọc công khai cho Catalog sản phẩm (anon chỉ thấy hàng đang mở bán)
    EXECUTE 'DROP POLICY IF EXISTS products_public_read ON public.products';
    EXECUTE 'CREATE POLICY products_public_read ON public.products FOR SELECT TO anon USING (is_active = true)';

    EXECUTE 'DROP POLICY IF EXISTS product_variants_public_read ON public.product_variants';
    EXECUTE 'CREATE POLICY product_variants_public_read ON public.product_variants FOR SELECT TO anon USING (is_active = true)';

    -- 5. Policies cho Owner (Toàn quyền mọi bảng)
    EXECUTE 'DROP POLICY IF EXISTS store_settings_owner_all ON public.store_settings';
    EXECUTE 'CREATE POLICY store_settings_owner_all ON public.store_settings FOR ALL TO authenticated USING ((SELECT private.current_admin_role()) = ''owner'') WITH CHECK ((SELECT private.current_admin_role()) = ''owner'')';

    EXECUTE 'DROP POLICY IF EXISTS admin_users_owner_all ON public.admin_users';
    EXECUTE 'CREATE POLICY admin_users_owner_all ON public.admin_users FOR ALL TO authenticated USING ((SELECT private.current_admin_role()) = ''owner'') WITH CHECK ((SELECT private.current_admin_role()) = ''owner'')';

    EXECUTE 'DROP POLICY IF EXISTS admin_users_self_read ON public.admin_users';
    EXECUTE 'CREATE POLICY admin_users_self_read ON public.admin_users FOR SELECT TO authenticated USING (auth_user_id = (SELECT auth.uid()))';

    EXECUTE 'DROP POLICY IF EXISTS products_owner_all ON public.products';
    EXECUTE 'CREATE POLICY products_owner_all ON public.products FOR ALL TO authenticated USING ((SELECT private.current_admin_role()) = ''owner'') WITH CHECK ((SELECT private.current_admin_role()) = ''owner'')';

    EXECUTE 'DROP POLICY IF EXISTS product_variants_owner_all ON public.product_variants';
    EXECUTE 'CREATE POLICY product_variants_owner_all ON public.product_variants FOR ALL TO authenticated USING ((SELECT private.current_admin_role()) = ''owner'') WITH CHECK ((SELECT private.current_admin_role()) = ''owner'')';

    EXECUTE 'DROP POLICY IF EXISTS marketing_spend_owner_all ON public.marketing_spend';
    EXECUTE 'CREATE POLICY marketing_spend_owner_all ON public.marketing_spend FOR ALL TO authenticated USING ((SELECT private.current_admin_role()) = ''owner'') WITH CHECK ((SELECT private.current_admin_role()) = ''owner'')';

    EXECUTE 'DROP POLICY IF EXISTS web_events_owner_all ON public.web_events';
    EXECUTE 'CREATE POLICY web_events_owner_all ON public.web_events FOR ALL TO authenticated USING ((SELECT private.current_admin_role()) = ''owner'') WITH CHECK ((SELECT private.current_admin_role()) = ''owner'')';

    EXECUTE 'DROP POLICY IF EXISTS pii_cleanup_logs_owner_all ON public.pii_cleanup_logs';
    EXECUTE 'CREATE POLICY pii_cleanup_logs_owner_all ON public.pii_cleanup_logs FOR ALL TO authenticated USING ((SELECT private.current_admin_role()) = ''owner'') WITH CHECK ((SELECT private.current_admin_role()) = ''owner'')';

    -- 6. Policies cho cả Owner + 2 Staff ngang hàng (vận hành đơn, tư vấn chốt giá, viết/video, giao hàng TP.HCM)
    EXECUTE 'DROP POLICY IF EXISTS store_settings_staff_read ON public.store_settings';
    EXECUTE 'CREATE POLICY store_settings_staff_read ON public.store_settings FOR SELECT TO authenticated USING ((SELECT private.current_admin_role()) IN (''owner'', ''staff''))';

    EXECUTE 'DROP POLICY IF EXISTS products_staff_read ON public.products';
    EXECUTE 'CREATE POLICY products_staff_read ON public.products FOR SELECT TO authenticated USING ((SELECT private.current_admin_role()) IN (''owner'', ''staff''))';

    EXECUTE 'DROP POLICY IF EXISTS product_variants_staff_read ON public.product_variants';
    EXECUTE 'CREATE POLICY product_variants_staff_read ON public.product_variants FOR SELECT TO authenticated USING ((SELECT private.current_admin_role()) IN (''owner'', ''staff''))';

    EXECUTE 'DROP POLICY IF EXISTS customers_team_rw ON public.customers';
    EXECUTE 'CREATE POLICY customers_team_rw ON public.customers FOR SELECT TO authenticated USING ((SELECT private.current_admin_role()) IN (''owner'', ''staff''))';

    EXECUTE 'DROP POLICY IF EXISTS customers_team_insert ON public.customers';
    EXECUTE 'CREATE POLICY customers_team_insert ON public.customers FOR INSERT TO authenticated WITH CHECK ((SELECT private.current_admin_role()) IN (''owner'', ''staff''))';

    EXECUTE 'DROP POLICY IF EXISTS customers_team_update ON public.customers';
    EXECUTE 'CREATE POLICY customers_team_update ON public.customers FOR UPDATE TO authenticated USING ((SELECT private.current_admin_role()) IN (''owner'', ''staff'')) WITH CHECK ((SELECT private.current_admin_role()) IN (''owner'', ''staff''))';

    EXECUTE 'DROP POLICY IF EXISTS orders_team_read ON public.orders';
    EXECUTE 'CREATE POLICY orders_team_read ON public.orders FOR SELECT TO authenticated USING ((SELECT private.current_admin_role()) IN (''owner'', ''staff''))';

    EXECUTE 'DROP POLICY IF EXISTS orders_team_insert ON public.orders';
    EXECUTE 'CREATE POLICY orders_team_insert ON public.orders FOR INSERT TO authenticated WITH CHECK ((SELECT private.current_admin_role()) IN (''owner'', ''staff''))';

    EXECUTE 'DROP POLICY IF EXISTS orders_team_update ON public.orders';
    EXECUTE 'CREATE POLICY orders_team_update ON public.orders FOR UPDATE TO authenticated USING ((SELECT private.current_admin_role()) IN (''owner'', ''staff'')) WITH CHECK ((SELECT private.current_admin_role()) IN (''owner'', ''staff''))';

    EXECUTE 'DROP POLICY IF EXISTS orders_owner_delete ON public.orders';
    EXECUTE 'CREATE POLICY orders_owner_delete ON public.orders FOR DELETE TO authenticated USING ((SELECT private.current_admin_role()) = ''owner'')';

    EXECUTE 'DROP POLICY IF EXISTS order_items_team_read ON public.order_items';
    EXECUTE 'CREATE POLICY order_items_team_read ON public.order_items FOR SELECT TO authenticated USING ((SELECT private.current_admin_role()) IN (''owner'', ''staff''))';

    EXECUTE 'DROP POLICY IF EXISTS order_items_team_insert ON public.order_items';
    EXECUTE 'CREATE POLICY order_items_team_insert ON public.order_items FOR INSERT TO authenticated WITH CHECK ((SELECT private.current_admin_role()) IN (''owner'', ''staff''))';

    EXECUTE 'DROP POLICY IF EXISTS order_items_team_update ON public.order_items';
    EXECUTE 'CREATE POLICY order_items_team_update ON public.order_items FOR UPDATE TO authenticated USING ((SELECT private.current_admin_role()) IN (''owner'', ''staff'')) WITH CHECK ((SELECT private.current_admin_role()) IN (''owner'', ''staff''))';

    EXECUTE 'DROP POLICY IF EXISTS order_status_logs_team_read ON public.order_status_logs';
    EXECUTE 'CREATE POLICY order_status_logs_team_read ON public.order_status_logs FOR SELECT TO authenticated USING ((SELECT private.current_admin_role()) IN (''owner'', ''staff''))';

    EXECUTE 'DROP POLICY IF EXISTS order_status_logs_team_insert ON public.order_status_logs';
    EXECUTE 'CREATE POLICY order_status_logs_team_insert ON public.order_status_logs FOR INSERT TO authenticated WITH CHECK ((SELECT private.current_admin_role()) IN (''owner'', ''staff''))';

    EXECUTE 'DROP POLICY IF EXISTS payments_team_read ON public.payments';
    EXECUTE 'CREATE POLICY payments_team_read ON public.payments FOR SELECT TO authenticated USING ((SELECT private.current_admin_role()) IN (''owner'', ''staff''))';

    EXECUTE 'DROP POLICY IF EXISTS payments_team_insert ON public.payments';
    EXECUTE 'CREATE POLICY payments_team_insert ON public.payments FOR INSERT TO authenticated WITH CHECK ((SELECT private.current_admin_role()) IN (''owner'', ''staff''))';

    EXECUTE 'DROP POLICY IF EXISTS payments_owner_update ON public.payments';
    EXECUTE 'CREATE POLICY payments_owner_update ON public.payments FOR UPDATE TO authenticated USING ((SELECT private.current_admin_role()) = ''owner'') WITH CHECK ((SELECT private.current_admin_role()) = ''owner'')';

  END IF;
END $$;

COMMIT;
