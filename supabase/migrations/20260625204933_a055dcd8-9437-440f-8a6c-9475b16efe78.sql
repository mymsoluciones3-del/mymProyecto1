
-- Add product columns
ALTER TABLE public.products
  ADD COLUMN IF NOT EXISTS description text,
  ADD COLUMN IF NOT EXISTS published_price numeric(12,2),
  ADD COLUMN IF NOT EXISTS sale_price numeric(12,2),
  ADD COLUMN IF NOT EXISTS product_url text;

-- Re-assign admin role to master user
INSERT INTO public.user_roles (user_id, role)
VALUES ('1e7b8787-4364-4273-94f2-2a097ad3444c', 'administrador')
ON CONFLICT (user_id, role) DO NOTHING;

-- Protect master admin: prevent DELETE/UPDATE of administrador role for this user
CREATE OR REPLACE FUNCTION public.protect_master_admin()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  IF TG_OP = 'DELETE' THEN
    IF OLD.user_id = '1e7b8787-4364-4273-94f2-2a097ad3444c'::uuid AND OLD.role = 'administrador' THEN
      RAISE EXCEPTION 'No se puede quitar el rol de administrador al usuario maestro';
    END IF;
    RETURN OLD;
  ELSIF TG_OP = 'UPDATE' THEN
    IF OLD.user_id = '1e7b8787-4364-4273-94f2-2a097ad3444c'::uuid AND OLD.role = 'administrador'
       AND (NEW.user_id <> OLD.user_id OR NEW.role <> OLD.role) THEN
      RAISE EXCEPTION 'No se puede modificar el rol de administrador del usuario maestro';
    END IF;
    RETURN NEW;
  END IF;
  RETURN NULL;
END;
$$;

DROP TRIGGER IF EXISTS trg_protect_master_admin ON public.user_roles;
CREATE TRIGGER trg_protect_master_admin
  BEFORE UPDATE OR DELETE ON public.user_roles
  FOR EACH ROW EXECUTE FUNCTION public.protect_master_admin();

-- Seed services if not present
INSERT INTO public.services (name, estimated_price, active)
SELECT v.name, 160000, true
FROM (VALUES ('Albañilería'), ('Reformas'), ('Pintura'), ('Electricidad'), ('Plomería'), ('Refrigeración'), ('Durlock')) AS v(name)
WHERE NOT EXISTS (SELECT 1 FROM public.services s WHERE lower(s.name) = lower(v.name));
