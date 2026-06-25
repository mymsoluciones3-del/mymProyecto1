import { createFileRoute } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Progress } from "@/components/ui/progress";
import { Badge } from "@/components/ui/badge";
import { ResponsiveContainer, BarChart, Bar, XAxis, YAxis, Tooltip, PieChart, Pie, Cell, Legend } from "recharts";
import { LAUNCH_DATE, PHASE_STATUS_LABEL, daysUntilLaunch } from "@/lib/constants";
import { format } from "date-fns";
import { es } from "date-fns/locale";

export const Route = createFileRoute("/_authenticated/indicadores")({ component: KPIs });

const COLORS = ["oklch(0.28 0.08 255)", "oklch(0.72 0.18 50)", "oklch(0.65 0.16 155)", "oklch(0.6 0.22 25)"];

function KPIs() {
  const { data } = useQuery({
    queryKey: ["kpis"],
    queryFn: async () => {
      const [tasks, phases] = await Promise.all([
        supabase.from("tasks").select("status"),
        supabase.from("phases").select("*"),
      ]);
      return { tasks: tasks.data ?? [], phases: phases.data ?? [] };
    },
  });

  const tasks = data?.tasks ?? [];
  const phases = data?.phases ?? [];
  const done = tasks.filter((t) => t.status === "finalizado").length;
  const total = tasks.length;
  const avg = phases.length ? Math.round(phases.reduce((s, p) => s + (p.progress ?? 0), 0) / phases.length) : 0;
  const phasesDone = phases.filter((p) => p.status === "finalizado").length;

  const statusData = (["pendiente", "en_progreso", "finalizado", "bloqueado"] as const).map((k) => ({
    name: PHASE_STATUS_LABEL[k],
    value: tasks.filter((t) => t.status === k).length,
  }));

  const phaseData = phases.map((p) => ({ name: `F${p.number}`, avance: p.progress ?? 0 }));

  return (
    <div className="space-y-6">
      <div className="grid gap-4 md:grid-cols-4">
        <Big label="Avance proyecto" value={`${avg}%`} accent>
          <Progress value={avg} className="mt-2 h-2" />
        </Big>
        <Big label="Tareas completadas" value={`${done}/${total}`} success />
        <Big label="Objetivos / fases" value={`${phasesDone}/${phases.length}`} />
        <Big label="Días al lanzamiento" value={String(daysUntilLaunch())} accent>
          <div className="text-[10px] text-muted-foreground mt-2 uppercase tracking-wider">
            {format(LAUNCH_DATE, "EEEE d MMM yyyy", { locale: es })}
          </div>
        </Big>
      </div>

      <div className="grid gap-4 lg:grid-cols-2">
        <Card>
          <CardHeader><CardTitle className="text-base">Avance por fase</CardTitle></CardHeader>
          <CardContent className="h-72">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={phaseData}>
                <XAxis dataKey="name" stroke="currentColor" fontSize={12} />
                <YAxis stroke="currentColor" fontSize={12} domain={[0, 100]} />
                <Tooltip contentStyle={{ backgroundColor: "var(--card)", border: "1px solid var(--border)" }} />
                <Bar dataKey="avance" fill="oklch(0.72 0.18 50)" radius={[8, 8, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </CardContent>
        </Card>

        <Card>
          <CardHeader><CardTitle className="text-base">Distribución de tareas</CardTitle></CardHeader>
          <CardContent className="h-72">
            <ResponsiveContainer width="100%" height="100%">
              <PieChart>
                <Pie data={statusData} dataKey="value" nameKey="name" innerRadius={50} outerRadius={90}>
                  {statusData.map((_, i) => <Cell key={i} fill={COLORS[i % COLORS.length]} />)}
                </Pie>
                <Tooltip contentStyle={{ backgroundColor: "var(--card)", border: "1px solid var(--border)" }} />
                <Legend />
              </PieChart>
            </ResponsiveContainer>
          </CardContent>
        </Card>
      </div>

      <Card>
        <CardHeader><CardTitle className="text-base">Detalle por fase</CardTitle></CardHeader>
        <CardContent className="space-y-3">
          {phases.map((p) => (
            <div key={p.id} className="flex items-center gap-4">
              <div className="w-32 text-sm font-medium">Fase {p.number}: {p.name}</div>
              <div className="flex-1"><Progress value={p.progress ?? 0} className="h-2" /></div>
              <Badge variant="outline" className="w-24 justify-center">{p.progress ?? 0}%</Badge>
            </div>
          ))}
        </CardContent>
      </Card>
    </div>
  );
}

function Big({ label, value, accent, success, children }: { label: string; value: string; accent?: boolean; success?: boolean; children?: React.ReactNode }) {
  const color = success ? "text-[color:var(--color-success)]" : accent ? "text-[color:var(--color-accent)]" : "text-primary";
  return (
    <Card><CardContent className="p-5">
      <div className="text-xs uppercase tracking-wider text-muted-foreground">{label}</div>
      <div className={`font-display text-4xl font-bold mt-2 ${color}`}>{value}</div>
      {children}
    </CardContent></Card>
  );
}
