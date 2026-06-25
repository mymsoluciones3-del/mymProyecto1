import { Link, useRouterState, useNavigate } from "@tanstack/react-router";
import {
  LayoutDashboard, ListChecks, GanttChart, CalendarDays, Package,
  Wrench, Users, BarChart3, Target, LogOut, Rocket,
} from "lucide-react";
import { cn } from "@/lib/utils";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/use-auth";
import { useQueryClient } from "@tanstack/react-query";

const nav = [
  { to: "/dashboard", icon: LayoutDashboard, label: "Dashboard" },
  { to: "/plan", icon: Target, label: "Plan de Lanzamiento" },
  { to: "/tareas", icon: ListChecks, label: "Tareas" },
  { to: "/gantt", icon: GanttChart, label: "Diagrama de Gantt" },
  { to: "/reuniones", icon: CalendarDays, label: "Reuniones" },
  { to: "/productos", icon: Package, label: "Productos" },
  { to: "/servicios", icon: Wrench, label: "Servicios" },
  { to: "/equipo", icon: Users, label: "Equipo" },
  { to: "/indicadores", icon: BarChart3, label: "Indicadores" },
] as const;

export function AppSidebar() {
  const pathname = useRouterState({ select: (s) => s.location.pathname });
  const { profile, roles } = useAuth();
  const navigate = useNavigate();
  const qc = useQueryClient();

  const handleSignOut = async () => {
    await qc.cancelQueries();
    qc.clear();
    await supabase.auth.signOut();
    navigate({ to: "/auth", replace: true });
  };

  return (
    <aside className="hidden md:flex w-64 shrink-0 flex-col bg-sidebar text-sidebar-foreground border-r border-sidebar-border">
      <div className="px-5 py-5 border-b border-sidebar-border">
        <div className="flex items-center gap-3">
          <div className="size-10 rounded-lg accent-gradient grid place-items-center text-white shadow-md">
            <Rocket className="size-5" />
          </div>
          <div>
            <div className="font-display text-lg font-bold leading-none">MyM</div>
            <div className="text-[11px] tracking-wider uppercase text-sidebar-foreground/60">Soluciones</div>
          </div>
        </div>
      </div>

      <nav className="flex-1 overflow-y-auto px-2 py-4 space-y-0.5">
        {nav.map((item) => {
          const active = pathname === item.to || (item.to !== "/dashboard" && pathname.startsWith(item.to));
          return (
            <Link
              key={item.to}
              to={item.to}
              className={cn(
                "flex items-center gap-3 px-3 py-2 rounded-md text-sm transition-colors",
                active
                  ? "bg-accent text-accent-foreground font-medium shadow-sm"
                  : "text-sidebar-foreground/80 hover:bg-sidebar-accent hover:text-sidebar-accent-foreground"
              )}
            >
              <item.icon className="size-4" />
              <span>{item.label}</span>
            </Link>
          );
        })}
      </nav>

      <div className="px-3 py-3 border-t border-sidebar-border">
        <div className="flex items-center gap-3 px-2 py-2 rounded-md bg-sidebar-accent/50">
          <div className="size-9 rounded-full brand-gradient grid place-items-center text-white text-sm font-semibold">
            {(profile?.full_name || profile?.email || "?").slice(0, 1).toUpperCase()}
          </div>
          <div className="flex-1 min-w-0">
            <div className="text-sm font-medium truncate">{profile?.full_name || profile?.email}</div>
            <div className="text-[11px] uppercase tracking-wide text-sidebar-foreground/60 truncate">
              {roles[0] ?? "sin rol"}
            </div>
          </div>
          <button onClick={handleSignOut} title="Cerrar sesión" className="p-1.5 rounded hover:bg-sidebar-accent">
            <LogOut className="size-4" />
          </button>
        </div>
      </div>
    </aside>
  );
}
