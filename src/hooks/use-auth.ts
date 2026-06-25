import { useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import type { User } from "@supabase/supabase-js";

export type AppRole = "administrador" | "compras" | "ventas" | "operaciones";

export interface ProfileRow {
  id: string;
  full_name: string | null;
  email: string | null;
  avatar_url: string | null;
  area: string | null;
}

export function useAuth() {
  const [user, setUser] = useState<User | null>(null);
  const [profile, setProfile] = useState<ProfileRow | null>(null);
  const [roles, setRoles] = useState<AppRole[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let active = true;

    const load = async () => {
      const { data } = await supabase.auth.getUser();
      if (!active) return;
      const u = data.user ?? null;
      setUser(u);
      if (u) {
        const [{ data: p }, { data: r }] = await Promise.all([
          supabase.from("profiles").select("*").eq("id", u.id).maybeSingle(),
          supabase.from("user_roles").select("role").eq("user_id", u.id),
        ]);
        if (!active) return;
        setProfile((p as ProfileRow) ?? null);
        setRoles((r ?? []).map((x: { role: AppRole }) => x.role));
      } else {
        setProfile(null);
        setRoles([]);
      }
      setLoading(false);
    };
    load();

    const { data: sub } = supabase.auth.onAuthStateChange(() => load());
    return () => { active = false; sub.subscription.unsubscribe(); };
  }, []);

  return { user, profile, roles, loading, isAdmin: roles.includes("administrador") };
}
