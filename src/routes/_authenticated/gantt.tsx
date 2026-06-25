import { createFileRoute } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { PHASE_STATUS_LABEL, STATUS_COLORS } from "@/lib/constants";
import { differenceInDays, parseISO, format, max, min } from "date-fns";
import { es } from "date-fns/locale";

export const Route = createFileRoute("/_authenticated/gantt")({ component: GanttPage });

function GanttPage() {
  const { data: phases } = useQuery({
    queryKey: ["phases-gantt"],
    queryFn: async () => (await supabase.from("phases").select("*").order("number")).data ?? [],
  });
  const { data: tasks } = useQuery({
    queryKey: ["tasks-gantt"],
    queryFn: async () => (await supabase.from("tasks").select("*").order("start_date")).data ?? [],
  });

  const items = [
    ...((phases ?? []).map((p) => ({ ...p, _type: "phase" as const, label: `Fase ${p.number}: ${p.name}` }))),
    ...((tasks ?? []).filter((t) => t.start_date && t.due_date).map((t) => ({
      ...t, _type: "task" as const, label: t.title, start_date: t.start_date, end_date: t.due_date,
    }))),
  ];

  const validItems = items.filter((i) => i.start_date && i.end_date);
  if (validItems.length === 0) {
    return (
      <Card><CardContent className="p-10 text-center text-muted-foreground">Sin fechas para mostrar.</CardContent></Card>
    );
  }

  const allStart = min(validItems.map((i) => parseISO(i.start_date!)));
  const allEnd = max(validItems.map((i) => parseISO(i.end_date!)));
  const totalDays = Math.max(1, differenceInDays(allEnd, allStart));

  // month markers
  const months: { label: string; offset: number }[] = [];
  const cursor = new Date(allStart.getFullYear(), allStart.getMonth(), 1);
  while (cursor <= allEnd) {
    months.push({
      label: format(cursor, "MMM yy", { locale: es }),
      offset: (differenceInDays(cursor, allStart) / totalDays) * 100,
    });
    cursor.setMonth(cursor.getMonth() + 1);
  }

  return (
    <div className="space-y-4">
      <Card>
        <CardHeader><CardTitle className="text-base">Cronograma · Fases y Tareas</CardTitle></CardHeader>
        <CardContent>
          <div className="relative overflow-x-auto">
            <div className="min-w-[800px]">
              <div className="relative h-8 border-b border-border mb-3">
                {months.map((m, i) => (
                  <div key={i} className="absolute top-0 text-[10px] uppercase tracking-wider text-muted-foreground border-l border-border pl-1.5 h-full"
                    style={{ left: `${Math.min(m.offset, 98)}%` }}>
                    {m.label}
                  </div>
                ))}
              </div>
              <div className="space-y-2">
                {validItems.map((i) => {
                  const start = parseISO(i.start_date!);
                  const end = parseISO(i.end_date!);
                  const left = (differenceInDays(start, allStart) / totalDays) * 100;
                  const width = Math.max(1, (differenceInDays(end, start) / totalDays) * 100);
                  const isPhase = i._type === "phase";
                  return (
                    <div key={`${i._type}-${i.id}`} className="grid grid-cols-[220px_1fr] gap-3 items-center">
                      <div className="text-xs truncate flex items-center gap-2">
                        {isPhase && <span className="size-2 rounded-full bg-[color:var(--color-accent)]" />}
                        <span className={isPhase ? "font-semibold" : "text-muted-foreground"}>{i.label}</span>
                      </div>
                      <div className="relative h-7 bg-secondary/40 rounded">
                        <div
                          className={`absolute top-1 bottom-1 rounded ${isPhase ? "brand-gradient" : "bg-[color:var(--color-accent)]"} shadow-sm flex items-center px-2`}
                          style={{ left: `${left}%`, width: `${width}%`, minWidth: 8 }}
                          title={`${format(start, "d MMM", { locale: es })} – ${format(end, "d MMM yyyy", { locale: es })}`}
                        >
                          <Badge variant="outline" className={`text-[10px] py-0 h-4 ${STATUS_COLORS[(i as any).status ?? "pendiente"]} border-0 bg-white/80 text-foreground`}>
                            {PHASE_STATUS_LABEL[(i as any).status ?? "pendiente"]}
                          </Badge>
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          </div>
        </CardContent>
      </Card>
      <p className="text-xs text-muted-foreground">
        Editá fechas desde las pantallas de Plan y Tareas; el cronograma se actualiza automáticamente.
      </p>
    </div>
  );
}
