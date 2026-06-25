import { createFileRoute, Outlet, redirect, useRouterState } from "@tanstack/react-router";
import { supabase } from "@/integrations/supabase/client";
import { AppSidebar } from "@/components/app-sidebar";

export const Route = createFileRoute("/_authenticated")({
  ssr: false,
  beforeLoad: async () => {
    const { data, error } = await supabase.auth.getUser();
    if (error || !data.user) throw redirect({ to: "/auth" });
    return { user: data.user };
  },
  component: AuthedLayout,
});

const TITLES: Record<string, string> = {
  "/dashboard": "Dashboard",
  "/plan": "Plan de Lanzamiento",
  "/tareas": "Gestión de Tareas",
  "/gantt": "Diagrama de Gantt",
  "/reuniones": "Reuniones Semanales",
  "/productos": "Productos",
  "/servicios": "Servicios",
  "/equipo": "Equipo",
  "/indicadores": "Indicadores",
};

function AuthedLayout() {
  const pathname = useRouterState({ select: (s) => s.location.pathname });
  const title = Object.entries(TITLES).find(([k]) => pathname.startsWith(k))?.[1] ?? "MyM";

  return (
    <div className="min-h-screen flex w-full bg-background">
      <AppSidebar />
      <div className="flex-1 flex flex-col min-w-0">
        <header className="h-14 border-b border-border bg-card/60 backdrop-blur flex items-center px-6">
          <h1 className="font-display text-lg font-semibold">{title}</h1>
          <div className="ml-auto text-xs text-muted-foreground">
            Lanzamiento: <span className="font-semibold text-[color:var(--color-accent)]">01 · 08 · 2026</span>
          </div>
        </header>
        <main className="flex-1 overflow-auto p-6">
          <Outlet />
        </main>
      </div>
    </div>
  );
}
