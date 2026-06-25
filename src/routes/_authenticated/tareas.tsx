import { createFileRoute } from "@tanstack/react-router";
import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { Card } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Tabs, TabsList, TabsTrigger, TabsContent } from "@/components/ui/tabs";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger, DialogFooter } from "@/components/ui/dialog";
import { Calendar } from "@/components/ui/calendar";
import { PHASE_STATUS_LABEL, PRIORITY_COLORS, PRIORITY_LABEL, STATUS_COLORS } from "@/lib/constants";
import { Plus, LayoutGrid, List, Calendar as CalendarIcon, AlertTriangle, Pencil, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { format, parseISO, isSameDay } from "date-fns";
import { es } from "date-fns/locale";
import { useAuth } from "@/hooks/use-auth";

type Task = {
  id: string; title: string; description: string | null;
  status: "pendiente" | "en_progreso" | "finalizado" | "bloqueado";
  priority: "baja" | "media" | "alta" | "critica";
  due_date: string | null; start_date: string | null;
  assignee_id: string | null; phase_id: string | null;
};

const COLUMNS: Task["status"][] = ["pendiente", "en_progreso", "finalizado", "bloqueado"];

export const Route = createFileRoute("/_authenticated/tareas")({ component: TasksPage });

function TasksPage() {
  const qc = useQueryClient();
  const { user, isAdmin } = useAuth();
  const [open, setOpen] = useState(false);
  const [view, setView] = useState<"kanban" | "list" | "calendar">("kanban");
  const [editing, setEditing] = useState<Task | null>(null);

  const { data: tasks } = useQuery({
    queryKey: ["tasks"],
    queryFn: async () => ((await supabase.from("tasks").select("*").order("due_date", { ascending: true })).data ?? []) as Task[],
  });
  const { data: phases } = useQuery({
    queryKey: ["phases-min"],
    queryFn: async () => (await supabase.from("phases").select("id,name,number").order("number")).data ?? [],
  });
  const { data: people } = useQuery({
    queryKey: ["profiles-min"],
    queryFn: async () => (await supabase.from("profiles").select("id,full_name,email")).data ?? [],
  });

  const create = useMutation({
    mutationFn: async (payload: Partial<Task>) => {
      const { error } = await supabase.from("tasks").insert({ ...payload, created_by: user?.id } as never);
      if (error) throw error;
    },
    onSuccess: () => { qc.invalidateQueries({ queryKey: ["tasks"] }); toast.success("Tarea creada"); setOpen(false); },
    onError: (e) => toast.error(e.message),
  });
  const updateStatus = useMutation({
    mutationFn: async (p: { id: string; status: Task["status"] }) => {
      const { error } = await supabase.from("tasks").update({ status: p.status }).eq("id", p.id);
      if (error) throw error;
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: ["tasks"] }),
  });

  const updateTask = useMutation({
    mutationFn: async (p: { id: string; patch: Partial<Task> }) => {
      const { error } = await supabase.from("tasks").update(p.patch as never).eq("id", p.id);
      if (error) throw error;
    },
    onSuccess: () => { qc.invalidateQueries({ queryKey: ["tasks"] }); toast.success("Tarea actualizada"); setEditing(null); },
    onError: (e) => toast.error(e.message),
  });

  const removeTask = useMutation({
    mutationFn: async (id: string) => {
      const { error } = await supabase.from("tasks").delete().eq("id", id);
      if (error) throw error;
    },
    onSuccess: () => { qc.invalidateQueries({ queryKey: ["tasks"] }); toast.success("Tarea eliminada"); },
    onError: (e) => toast.error(e.message),
  });

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <Tabs value={view} onValueChange={(v) => setView(v as typeof view)}>
          <TabsList>
            <TabsTrigger value="kanban"><LayoutGrid className="size-4 mr-1.5" /> Kanban</TabsTrigger>
            <TabsTrigger value="list"><List className="size-4 mr-1.5" /> Lista</TabsTrigger>
            <TabsTrigger value="calendar"><CalendarIcon className="size-4 mr-1.5" /> Calendario</TabsTrigger>
          </TabsList>
        </Tabs>

        <Dialog open={open} onOpenChange={setOpen}>
          <DialogTrigger asChild>
            <Button className="bg-accent text-accent-foreground hover:bg-accent/90">
              <Plus className="size-4 mr-1.5" /> Nueva tarea
            </Button>
          </DialogTrigger>
          <TaskForm onSubmit={(d) => create.mutate(d)} phases={phases ?? []} people={people ?? []} />
        </Dialog>
      </div>

      {view === "kanban" && (
        <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-4">
          {COLUMNS.map((col) => {
            const items = (tasks ?? []).filter((t) => t.status === col);
            return (
              <div key={col} className="bg-secondary/40 rounded-lg p-3 min-h-[200px]">
                <div className="flex items-center justify-between mb-3">
                  <Badge variant="outline" className={STATUS_COLORS[col]}>{PHASE_STATUS_LABEL[col]}</Badge>
                  <span className="text-xs text-muted-foreground">{items.length}</span>
                </div>
                <div className="space-y-2">
                  {items.map((t) => (
                    <Card key={t.id} className="p-3 space-y-2 hover:shadow-md transition-shadow">
                      <div className="flex items-start justify-between gap-2">
                        <button onClick={() => setEditing(t)} className="text-sm font-medium text-left hover:underline flex-1">
                          {t.title}
                        </button>
                        <Badge className={PRIORITY_COLORS[t.priority]}>{PRIORITY_LABEL[t.priority]}</Badge>
                      </div>
                      {t.due_date && (
                        <div className="text-xs text-muted-foreground flex items-center gap-1">
                          <CalendarIcon className="size-3" />
                          {format(parseISO(t.due_date), "d MMM", { locale: es })}
                        </div>
                      )}
                      <Select value={t.status} onValueChange={(v) => updateStatus.mutate({ id: t.id, status: v as Task["status"] })}>
                        <SelectTrigger className="h-7 text-xs"><SelectValue /></SelectTrigger>
                        <SelectContent>
                          {COLUMNS.map((c) => <SelectItem key={c} value={c}>{PHASE_STATUS_LABEL[c]}</SelectItem>)}
                        </SelectContent>
                      </Select>
                      <div className="flex gap-1.5 pt-1">
                        <Button variant="ghost" size="sm" className="h-7 px-2 text-xs flex-1" onClick={() => setEditing(t)}>
                          <Pencil className="size-3 mr-1" /> Editar
                        </Button>
                        {isAdmin && (
                          <Button variant="ghost" size="sm" className="h-7 px-2 text-xs text-[color:var(--color-destructive)]"
                            onClick={() => { if (confirm("¿Eliminar tarea?")) removeTask.mutate(t.id); }}>
                            <Trash2 className="size-3" />
                          </Button>
                        )}
                      </div>
                    </Card>
                  ))}
                  {items.length === 0 && <p className="text-xs text-muted-foreground text-center py-6">Vacío</p>}
                </div>
              </div>
            );
          })}
        </div>
      )}

      {view === "list" && (
        <Card>
          <div className="divide-y divide-border">
            <div className="grid grid-cols-12 gap-2 px-4 py-2 text-xs uppercase tracking-wide text-muted-foreground bg-secondary/40">
              <div className="col-span-5">Tarea</div>
              <div className="col-span-2">Estado</div>
              <div className="col-span-2">Prioridad</div>
              <div className="col-span-2">Vencimiento</div>
              <div className="col-span-1">!</div>
            </div>
            {(tasks ?? []).map((t) => {
              const overdue = t.due_date && t.status !== "finalizado" && new Date(t.due_date) < new Date();
              return (
                <div key={t.id} className="grid grid-cols-12 gap-2 px-4 py-3 text-sm items-center hover:bg-secondary/30">
                  <div className="col-span-5">
                    <button onClick={() => setEditing(t)} className="font-medium text-left hover:underline">{t.title}</button>
                    {t.description && <div className="text-xs text-muted-foreground truncate">{t.description}</div>}
                  </div>
                  <div className="col-span-2"><Badge variant="outline" className={STATUS_COLORS[t.status]}>{PHASE_STATUS_LABEL[t.status]}</Badge></div>
                  <div className="col-span-2"><Badge className={PRIORITY_COLORS[t.priority]}>{PRIORITY_LABEL[t.priority]}</Badge></div>
                  <div className="col-span-2 text-xs text-muted-foreground">
                    {t.due_date ? format(parseISO(t.due_date), "d MMM yyyy", { locale: es }) : "—"}
                  </div>
                  <div className="col-span-1 flex items-center gap-1">
                    {overdue && <AlertTriangle className="size-4 text-[color:var(--color-destructive)]" />}
                    <Button variant="ghost" size="icon" className="size-7" onClick={() => setEditing(t)}><Pencil className="size-3.5" /></Button>
                  </div>
                </div>
              );
            })}
            {(tasks ?? []).length === 0 && <p className="text-sm text-muted-foreground text-center py-10">Sin tareas todavía.</p>}
          </div>
        </Card>
      )}

      {view === "calendar" && <CalendarView tasks={tasks ?? []} />}

      <Dialog open={!!editing} onOpenChange={(o) => !o && setEditing(null)}>
        {editing && (
          <TaskForm
            initial={editing}
            submitLabel="Guardar cambios"
            title="Editar tarea"
            onSubmit={(patch) => updateTask.mutate({ id: editing.id, patch })}
            phases={phases ?? []}
            people={people ?? []}
          />
        )}
      </Dialog>
    </div>
  );
}

function CalendarView({ tasks }: { tasks: Task[] }) {
  const [selected, setSelected] = useState<Date | undefined>(new Date());
  const dueDates = tasks.filter((t) => t.due_date).map((t) => parseISO(t.due_date!));
  const dayTasks = selected ? tasks.filter((t) => t.due_date && isSameDay(parseISO(t.due_date), selected)) : [];

  return (
    <div className="grid gap-4 md:grid-cols-[auto_1fr]">
      <Card className="p-3">
        <Calendar mode="single" selected={selected} onSelect={setSelected} locale={es}
          modifiers={{ due: dueDates }}
          modifiersClassNames={{ due: "bg-accent/30 font-bold" }}
          className="pointer-events-auto" />
      </Card>
      <Card className="p-4">
        <h3 className="font-display font-semibold mb-3">
          {selected ? format(selected, "EEEE d 'de' MMMM", { locale: es }) : "Seleccioná un día"}
        </h3>
        <div className="space-y-2">
          {dayTasks.length === 0 && <p className="text-sm text-muted-foreground">Sin tareas este día.</p>}
          {dayTasks.map((t) => (
            <div key={t.id} className="flex items-center justify-between p-3 rounded-md bg-secondary/40">
              <span className="text-sm font-medium">{t.title}</span>
              <Badge className={PRIORITY_COLORS[t.priority]}>{PRIORITY_LABEL[t.priority]}</Badge>
            </div>
          ))}
        </div>
      </Card>
    </div>
  );
}

function TaskForm({
  onSubmit, phases, people, initial, submitLabel = "Crear tarea", title = "Nueva tarea",
}: {
  onSubmit: (d: Partial<Task>) => void;
  phases: { id: string; name: string; number: number }[];
  people: { id: string; full_name: string | null; email: string | null }[];
  initial?: Partial<Task>;
  submitLabel?: string;
  title?: string;
}) {
  const [t, setT] = useState<Partial<Task>>(initial ?? { priority: "media", status: "pendiente" });
  return (
    <DialogContent className="max-w-lg">
      <DialogHeader><DialogTitle>{title}</DialogTitle></DialogHeader>
      <div className="space-y-3">
        <div>
          <Label>Título</Label>
          <Input value={t.title ?? ""} onChange={(e) => setT({ ...t, title: e.target.value })} />
        </div>
        <div>
          <Label>Descripción</Label>
          <Textarea value={t.description ?? ""} onChange={(e) => setT({ ...t, description: e.target.value })} />
        </div>
        <div className="grid grid-cols-2 gap-3">
          <div>
            <Label>Prioridad</Label>
            <Select value={t.priority} onValueChange={(v) => setT({ ...t, priority: v as Task["priority"] })}>
              <SelectTrigger><SelectValue /></SelectTrigger>
              <SelectContent>
                {Object.entries(PRIORITY_LABEL).map(([v, l]) => <SelectItem key={v} value={v}>{l}</SelectItem>)}
              </SelectContent>
            </Select>
          </div>
          <div>
            <Label>Estado</Label>
            <Select value={t.status} onValueChange={(v) => setT({ ...t, status: v as Task["status"] })}>
              <SelectTrigger><SelectValue /></SelectTrigger>
              <SelectContent>
                {COLUMNS.map((c) => <SelectItem key={c} value={c}>{PHASE_STATUS_LABEL[c]}</SelectItem>)}
              </SelectContent>
            </Select>
          </div>
          <div>
            <Label>Fecha inicio</Label>
            <Input type="date" value={t.start_date ?? ""} onChange={(e) => setT({ ...t, start_date: e.target.value || null })} />
          </div>
          <div>
            <Label>Vencimiento</Label>
            <Input type="date" value={t.due_date ?? ""} onChange={(e) => setT({ ...t, due_date: e.target.value || null })} />
          </div>
          <div>
            <Label>Fase</Label>
            <Select value={t.phase_id ?? ""} onValueChange={(v) => setT({ ...t, phase_id: v })}>
              <SelectTrigger><SelectValue placeholder="—" /></SelectTrigger>
              <SelectContent>
                {phases.map((p) => <SelectItem key={p.id} value={p.id}>{p.number}. {p.name}</SelectItem>)}
              </SelectContent>
            </Select>
          </div>
          <div>
            <Label>Responsable</Label>
            <Select value={t.assignee_id ?? ""} onValueChange={(v) => setT({ ...t, assignee_id: v })}>
              <SelectTrigger><SelectValue placeholder="—" /></SelectTrigger>
              <SelectContent>
                {people.map((p) => <SelectItem key={p.id} value={p.id}>{p.full_name || p.email}</SelectItem>)}
              </SelectContent>
            </Select>
          </div>
        </div>
      </div>
      <DialogFooter>
        <Button disabled={!t.title} onClick={() => onSubmit(t)} className="bg-accent text-accent-foreground hover:bg-accent/90">
          {submitLabel}
        </Button>
      </DialogFooter>
    </DialogContent>
  );
}
