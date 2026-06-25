import { createFileRoute } from "@tanstack/react-router";
import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Progress } from "@/components/ui/progress";
import { Button } from "@/components/ui/button";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { PHASE_STATUS_LABEL, STATUS_COLORS } from "@/lib/constants";
import { format, parseISO } from "date-fns";
import { es } from "date-fns/locale";
import { Calendar, Target, Pencil } from "lucide-react";
import { toast } from "sonner";
import { useAuth } from "@/hooks/use-auth";

export const Route = createFileRoute("/_authenticated/plan")({ component: PlanPage });

function PlanPage() {
  const qc = useQueryClient();
  const { isAdmin } = useAuth();
  const { data: phases } = useQuery({
    queryKey: ["phases"],
    queryFn: async () => (await supabase.from("phases").select("*").order("number")).data ?? [],
  });

  const updatePhase = useMutation({
    mutationFn: async (p: { id: string; patch: Record<string, unknown> }) => {
      const { error } = await supabase.from("phases").update(p.patch as never).eq("id", p.id);
      if (error) throw error;
    },
    onSuccess: () => { qc.invalidateQueries({ queryKey: ["phases"] }); toast.success("Fase actualizada"); },
    onError: (e) => toast.error(e.message),
  });

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <p className="text-sm text-muted-foreground">6 fases operativas hacia el lanzamiento.</p>
      </div>

      <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
        {(phases ?? []).map((p) => (
          <Card key={p.id} className="overflow-hidden">
            <div className="h-1.5 brand-gradient" />
            <CardHeader className="pb-3">
              <div className="flex items-start justify-between gap-3">
                <div className="flex items-center gap-3">
                  <div className="size-10 rounded-lg accent-gradient grid place-items-center text-white font-display font-bold">
                    {p.number}
                  </div>
                  <CardTitle className="text-base">{p.name}</CardTitle>
                </div>
                <Badge variant="outline" className={STATUS_COLORS[p.status]}>
                  {PHASE_STATUS_LABEL[p.status]}
                </Badge>
                {isAdmin && <EditPhaseDialog phase={p} onSave={(patch) => updatePhase.mutate({ id: p.id, patch })} />}
              </div>
            </CardHeader>
            <CardContent className="space-y-4">
              <p className="text-sm text-muted-foreground">{p.description}</p>
              {p.objectives && (
                <div className="text-xs bg-secondary/50 rounded-md p-3 flex gap-2">
                  <Target className="size-3.5 shrink-0 mt-0.5 text-[color:var(--color-accent)]" />
                  <span>{p.objectives}</span>
                </div>
              )}
              <div className="grid grid-cols-2 gap-3 text-xs">
                <Field icon={Calendar} label="Inicio" value={p.start_date ? format(parseISO(p.start_date), "d MMM yyyy", { locale: es }) : "—"} />
                <Field icon={Calendar} label="Fin" value={p.end_date ? format(parseISO(p.end_date), "d MMM yyyy", { locale: es }) : "—"} />
              </div>
              <div>
                <div className="flex justify-between text-xs mb-1.5">
                  <span className="text-muted-foreground">Avance</span>
                  <span className="font-semibold">{p.progress ?? 0}%</span>
                </div>
                <Progress value={p.progress ?? 0} className="h-2" />
              </div>
              <div className="flex gap-2 pt-2 border-t border-border">
                <Select value={p.status} onValueChange={(v) => updatePhase.mutate({ id: p.id, patch: { status: v } })}>
                  <SelectTrigger className="h-8 text-xs flex-1"><SelectValue /></SelectTrigger>
                  <SelectContent>
                    {Object.entries(PHASE_STATUS_LABEL).map(([v, l]) => (
                      <SelectItem key={v} value={v}>{l}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
                <Input
                  type="number" min={0} max={100}
                  defaultValue={p.progress ?? 0}
                  className="h-8 w-20 text-xs"
                  onBlur={(e) => {
                    const v = Math.max(0, Math.min(100, Number(e.target.value)));
                    if (v !== p.progress) updatePhase.mutate({ id: p.id, patch: { progress: v } });
                  }}
                />
              </div>
            </CardContent>
          </Card>
        ))}
      </div>
    </div>
  );
}

function Field({ icon: Icon, label, value }: { icon: React.ElementType; label: string; value: string }) {
  return (
    <div className="flex items-center gap-2 text-muted-foreground">
      <Icon className="size-3.5" />
      <div><div className="text-[10px] uppercase">{label}</div><div className="text-foreground text-xs">{value}</div></div>
    </div>
  );
}

type PhaseRow = {
  id: string; number: number; name: string;
  description: string | null; objectives: string | null;
  start_date: string | null; end_date: string | null;
  status: string; progress: number | null;
};

function EditPhaseDialog({ phase, onSave }: { phase: PhaseRow; onSave: (patch: Record<string, unknown>) => void }) {
  const [open, setOpen] = useState(false);
  const [f, setF] = useState({
    name: phase.name,
    description: phase.description ?? "",
    objectives: phase.objectives ?? "",
    start_date: phase.start_date ?? "",
    end_date: phase.end_date ?? "",
    status: phase.status,
    progress: phase.progress ?? 0,
  });
  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <Button variant="ghost" size="icon" className="size-8" aria-label="Editar fase"><Pencil className="size-4" /></Button>
      </DialogTrigger>
      <DialogContent className="max-w-lg">
        <DialogHeader><DialogTitle>Editar fase {phase.number}</DialogTitle></DialogHeader>
        <div className="space-y-3">
          <div><Label>Nombre</Label><Input value={f.name} onChange={(e) => setF({ ...f, name: e.target.value })} /></div>
          <div><Label>Descripción</Label><Textarea value={f.description} onChange={(e) => setF({ ...f, description: e.target.value })} /></div>
          <div><Label>Objetivos</Label><Textarea value={f.objectives} onChange={(e) => setF({ ...f, objectives: e.target.value })} /></div>
          <div className="grid grid-cols-2 gap-3">
            <div><Label>Inicio</Label><Input type="date" value={f.start_date} onChange={(e) => setF({ ...f, start_date: e.target.value })} /></div>
            <div><Label>Fin</Label><Input type="date" value={f.end_date} onChange={(e) => setF({ ...f, end_date: e.target.value })} /></div>
            <div>
              <Label>Estado</Label>
              <Select value={f.status} onValueChange={(v) => setF({ ...f, status: v })}>
                <SelectTrigger><SelectValue /></SelectTrigger>
                <SelectContent>
                  {Object.entries(PHASE_STATUS_LABEL).map(([v, l]) => <SelectItem key={v} value={v}>{l}</SelectItem>)}
                </SelectContent>
              </Select>
            </div>
            <div><Label>Avance %</Label><Input type="number" min={0} max={100} value={f.progress}
              onChange={(e) => setF({ ...f, progress: Number(e.target.value) })} /></div>
          </div>
        </div>
        <DialogFooter>
          <Button className="bg-accent text-accent-foreground hover:bg-accent/90"
            onClick={() => {
              onSave({
                name: f.name,
                description: f.description || null,
                objectives: f.objectives || null,
                start_date: f.start_date || null,
                end_date: f.end_date || null,
                status: f.status,
                progress: Math.max(0, Math.min(100, f.progress)),
              });
              setOpen(false);
            }}>Guardar</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
