import { createFileRoute } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Progress } from "@/components/ui/progress";
import { Badge } from "@/components/ui/badge";
import {
  Rocket, CheckCircle2, AlertTriangle, Clock, TrendingUp,
  CalendarClock, ListTodo, Target,
} from "lucide-react";
import { LAUNCH_DATE, daysUntilLaunch, PHASE_STATUS_LABEL, STATUS_COLORS } from "@/lib/constants";
import { differenceInDays, format, parseISO } from "date-fns";
import { es } from "date-fns/locale";

export const Route = createFileRoute("/_authenticated/dashboard")({
  component: Dashboard,
});

function Dashboard() {
  const { data } = useQuery({
    queryKey: ["dashboard"],
    queryFn: async () => {
      const [tasks, phases, meetings] = await Promise.all([
        supabase.from("tasks").select("id,status,due_date,title,priority"),
        supabase.from("phases").select("*").order("number"),
        supabase.from("meetings").select("*").order("meeting_date", { ascending: false }).limit(1),
      ]);
      return {
        tasks: tasks.data ?? [],
        phases: phases.data ?? [],
        lastMeeting: meetings.data?.[0] ?? null,
      };
    },
  });

  const tasks = data?.tasks ?? [];
  const phases = data?.phases ?? [];
  const today = new Date();
  const done = tasks.filter((t) => t.status === "finalizado").length;
  const pending = tasks.filter((t) => t.status !== "finalizado").length;
  const overdue = tasks.filter(
    (t) => t.due_date && t.status !== "finalizado" && new Date(t.due_date) < today
  );
  const upcoming = tasks.filter((t) => {
    if (!t.due_date || t.status === "finalizado") return false;
    const d = differenceInDays(parseISO(t.due_date), today);
    return d >= 0 && d <= 7;
  });
  const totalProgress = phases.length
    ? Math.round(phases.reduce((s, p) => s + (p.progress ?? 0), 0) / phases.length)
    : 0;
  const daysLeft = daysUntilLaunch();

  // next friday
  const nextFriday = new Date(today);
  nextFriday.setDate(today.getDate() + ((5 - today.getDay() + 7) % 7 || 7));

  return (
    <div className="space-y-6">
      {/* HERO */}
      <Card className="brand-gradient text-white border-0 overflow-hidden">
        <CardContent className="p-8 flex flex-col md:flex-row md:items-center gap-6">
          <div className="size-16 rounded-2xl accent-gradient grid place-items-center shadow-xl">
            <Rocket className="size-8" />
          </div>
          <div className="flex-1">
            <div className="text-xs uppercase tracking-widest text-white/70">Objetivo principal</div>
            <div className="font-display text-3xl font-bold mt-1">Lanzar MyM Soluciones</div>
            <div className="text-sm text-white/80 mt-1">
              Fecha objetivo: {format(LAUNCH_DATE, "EEEE d 'de' MMMM 'de' yyyy", { locale: es })}
            </div>
          </div>
          <div className="text-center md:text-right">
            <div className="font-display text-5xl font-bold text-[color:var(--color-accent)]">{daysLeft}</div>
            <div className="text-xs uppercase tracking-widest text-white/70 mt-1">días restantes</div>
          </div>
        </CardContent>
      </Card>

      {/* KPI ROW */}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <Kpi icon={TrendingUp} label="Avance general" value={`${totalProgress}%`} accent>
          <Progress value={totalProgress} className="mt-3 h-2" />
        </Kpi>
        <Kpi icon={CheckCircle2} label="Tareas completadas" value={String(done)} tone="success" />
        <Kpi icon={ListTodo} label="Tareas pendientes" value={String(pending)} />
        <Kpi icon={AlertTriangle} label="Vencidas" value={String(overdue.length)} tone="destructive" />
      </div>

      {/* TWO COL */}
      <div className="grid gap-6 lg:grid-cols-3">
        <Card className="lg:col-span-2">
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-base">
              <Target className="size-4 text-[color:var(--color-accent)]" /> Plan de lanzamiento
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            {phases.map((p) => (
              <div key={p.id} className="space-y-1.5">
                <div className="flex items-center justify-between gap-3">
                  <div className="flex items-center gap-3 min-w-0">
                    <div className="size-8 rounded-md bg-secondary text-secondary-foreground grid place-items-center text-sm font-bold shrink-0">
                      {p.number}
                    </div>
                    <div className="min-w-0">
                      <div className="font-medium text-sm truncate">{p.name}</div>
                      <div className="text-xs text-muted-foreground truncate">{p.description}</div>
                    </div>
                  </div>
                  <Badge variant="outline" className={STATUS_COLORS[p.status]}>
                    {PHASE_STATUS_LABEL[p.status]}
                  </Badge>
                </div>
                <Progress value={p.progress ?? 0} className="h-1.5" />
              </div>
            ))}
          </CardContent>
        </Card>

        <div className="space-y-6">
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2 text-base">
                <CalendarClock className="size-4 text-[color:var(--color-accent)]" /> Próxima reunión
              </CardTitle>
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-display font-bold">
                {format(nextFriday, "EEEE d MMM", { locale: es })}
              </div>
              <div className="text-xs text-muted-foreground mt-1">Reunión semanal · Viernes</div>
              {data?.lastMeeting && (
                <div className="mt-4 pt-4 border-t border-border text-xs text-muted-foreground">
                  Última: {format(parseISO(data.lastMeeting.meeting_date), "d MMM yyyy", { locale: es })}
                </div>
              )}
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2 text-base">
                <Clock className="size-4 text-[color:var(--color-warning-foreground)]" /> Por vencer (7 días)
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-2">
              {upcoming.length === 0 && <p className="text-sm text-muted-foreground">Sin tareas próximas.</p>}
              {upcoming.slice(0, 5).map((t) => (
                <div key={t.id} className="flex items-center justify-between text-sm">
                  <span className="truncate">{t.title}</span>
                  <span className="text-xs text-muted-foreground shrink-0 ml-2">
                    {format(parseISO(t.due_date!), "d MMM", { locale: es })}
                  </span>
                </div>
              ))}
            </CardContent>
          </Card>
        </div>
      </div>

      {overdue.length > 0 && (
        <Card className="border-[color:var(--color-destructive)]/30 bg-[color:var(--color-destructive)]/5">
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-base text-[color:var(--color-destructive)]">
              <AlertTriangle className="size-4" /> Tareas vencidas
            </CardTitle>
          </CardHeader>
          <CardContent>
            <ul className="space-y-2">
              {overdue.slice(0, 6).map((t) => (
                <li key={t.id} className="flex items-center justify-between text-sm">
                  <span>{t.title}</span>
                  <span className="text-xs text-muted-foreground">
                    {format(parseISO(t.due_date!), "d MMM yyyy", { locale: es })}
                  </span>
                </li>
              ))}
            </ul>
          </CardContent>
        </Card>
      )}
    </div>
  );
}

function Kpi({
  icon: Icon, label, value, tone, accent, children,
}: {
  icon: React.ElementType;
  label: string;
  value: string;
  tone?: "success" | "destructive";
  accent?: boolean;
  children?: React.ReactNode;
}) {
  const toneClass =
    tone === "success" ? "text-[color:var(--color-success)]" :
    tone === "destructive" ? "text-[color:var(--color-destructive)]" :
    accent ? "text-[color:var(--color-accent)]" : "text-primary";
  return (
    <Card>
      <CardContent className="p-5">
        <div className="flex items-start justify-between">
          <div>
            <div className="text-xs uppercase tracking-wider text-muted-foreground">{label}</div>
            <div className={`font-display text-3xl font-bold mt-2 ${toneClass}`}>{value}</div>
          </div>
          <div className={`size-10 rounded-lg bg-secondary grid place-items-center ${toneClass}`}>
            <Icon className="size-5" />
          </div>
        </div>
        {children}
      </CardContent>
    </Card>
  );
}
