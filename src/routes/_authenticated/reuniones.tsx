import { createFileRoute } from "@tanstack/react-router";
import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger, DialogFooter } from "@/components/ui/dialog";
import { CalendarDays, Plus, Pencil, Trash2 } from "lucide-react";
import { format, parseISO, nextFriday } from "date-fns";
import { es } from "date-fns/locale";
import { toast } from "sonner";
import { useAuth } from "@/hooks/use-auth";

export const Route = createFileRoute("/_authenticated/reuniones")({ component: MeetingsPage });

function MeetingsPage() {
  const qc = useQueryClient();
  const { user } = useAuth();
  const [open, setOpen] = useState(false);
  const [editing, setEditing] = useState<any | null>(null);
  const friday = nextFriday(new Date());
  const [draft, setDraft] = useState({
    meeting_date: format(friday, "yyyy-MM-dd"),
    topics: "", decisions: "", pending: "", next_steps: "",
  });

  const { data: meetings } = useQuery({
    queryKey: ["meetings"],
    queryFn: async () => (await supabase.from("meetings").select("*").order("meeting_date", { ascending: false })).data ?? [],
  });

  const create = useMutation({
    mutationFn: async () => {
      const { error } = await supabase.from("meetings").insert({ ...draft, created_by: user?.id });
      if (error) throw error;
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["meetings"] });
      toast.success("Reunión registrada");
      setOpen(false);
      setDraft({ meeting_date: format(nextFriday(new Date()), "yyyy-MM-dd"), topics: "", decisions: "", pending: "", next_steps: "" });
    },
    onError: (e) => toast.error(e.message),
  });

  const updateMeeting = useMutation({
    mutationFn: async (m: any) => {
      const { error } = await supabase.from("meetings").update({
        meeting_date: m.meeting_date, topics: m.topics, decisions: m.decisions,
        pending: m.pending, next_steps: m.next_steps,
      }).eq("id", m.id);
      if (error) throw error;
    },
    onSuccess: () => { qc.invalidateQueries({ queryKey: ["meetings"] }); toast.success("Reunión actualizada"); setEditing(null); },
    onError: (e) => toast.error(e.message),
  });

  const removeMeeting = useMutation({
    mutationFn: async (id: string) => {
      const { error } = await supabase.from("meetings").delete().eq("id", id);
      if (error) throw error;
    },
    onSuccess: () => { qc.invalidateQueries({ queryKey: ["meetings"] }); toast.success("Reunión eliminada"); },
    onError: (e) => toast.error(e.message),
  });

  return (
    <div className="space-y-4">
      <Card className="brand-gradient text-white border-0">
        <CardContent className="p-6 flex items-center gap-4">
          <div className="size-12 rounded-xl accent-gradient grid place-items-center">
            <CalendarDays className="size-6" />
          </div>
          <div className="flex-1">
            <div className="text-xs uppercase tracking-widest text-white/70">Próxima reunión fija (viernes)</div>
            <div className="font-display text-2xl font-bold">{format(friday, "EEEE d 'de' MMMM yyyy", { locale: es })}</div>
          </div>
          <Dialog open={open} onOpenChange={setOpen}>
            <DialogTrigger asChild>
              <Button className="bg-accent text-accent-foreground hover:bg-accent/90"><Plus className="size-4 mr-1.5" /> Nueva reunión</Button>
            </DialogTrigger>
            <DialogContent className="max-w-xl">
              <DialogHeader><DialogTitle>Registrar reunión</DialogTitle></DialogHeader>
              <div className="space-y-3">
                <div><Label>Fecha</Label><Input type="date" value={draft.meeting_date} onChange={(e) => setDraft({ ...draft, meeting_date: e.target.value })} /></div>
                <div><Label>Temas a tratar</Label><Textarea value={draft.topics} onChange={(e) => setDraft({ ...draft, topics: e.target.value })} /></div>
                <div><Label>Decisiones tomadas</Label><Textarea value={draft.decisions} onChange={(e) => setDraft({ ...draft, decisions: e.target.value })} /></div>
                <div><Label>Pendientes</Label><Textarea value={draft.pending} onChange={(e) => setDraft({ ...draft, pending: e.target.value })} /></div>
                <div><Label>Próximos pasos</Label><Textarea value={draft.next_steps} onChange={(e) => setDraft({ ...draft, next_steps: e.target.value })} /></div>
              </div>
              <DialogFooter>
                <Button onClick={() => create.mutate()} className="bg-accent text-accent-foreground hover:bg-accent/90">Guardar</Button>
              </DialogFooter>
            </DialogContent>
          </Dialog>
        </CardContent>
      </Card>

      <div className="space-y-3">
        <h2 className="font-display text-lg font-semibold">Histórico</h2>
        {(meetings ?? []).length === 0 && <p className="text-sm text-muted-foreground">Aún no se registraron reuniones.</p>}
        {(meetings ?? []).map((m) => (
          <Card key={m.id}>
            <CardHeader className="pb-2">
              <div className="flex items-center justify-between gap-2">
                <CardTitle className="text-base flex items-center gap-2">
                  <CalendarDays className="size-4 text-[color:var(--color-accent)]" />
                  {format(parseISO(m.meeting_date), "EEEE d 'de' MMMM yyyy", { locale: es })}
                </CardTitle>
                <div className="flex gap-1">
                  <Button variant="ghost" size="icon" className="size-8" onClick={() => setEditing(m)}>
                    <Pencil className="size-4" />
                  </Button>
                  <Button variant="ghost" size="icon" className="size-8 text-[color:var(--color-destructive)]"
                    onClick={() => { if (confirm("¿Eliminar reunión?")) removeMeeting.mutate(m.id); }}>
                    <Trash2 className="size-4" />
                  </Button>
                </div>
              </div>
            </CardHeader>
            <CardContent className="grid gap-3 md:grid-cols-2 text-sm">
              <Block label="Temas" value={m.topics} />
              <Block label="Decisiones" value={m.decisions} />
              <Block label="Pendientes" value={m.pending} />
              <Block label="Próximos pasos" value={m.next_steps} />
            </CardContent>
          </Card>
        ))}
      </div>

      <Dialog open={!!editing} onOpenChange={(o) => !o && setEditing(null)}>
        <DialogContent className="max-w-xl">
          <DialogHeader><DialogTitle>Editar reunión</DialogTitle></DialogHeader>
          {editing && (
            <div className="space-y-3">
              <div><Label>Fecha</Label><Input type="date" value={editing.meeting_date}
                onChange={(e) => setEditing({ ...editing, meeting_date: e.target.value })} /></div>
              <div><Label>Temas a tratar</Label><Textarea value={editing.topics ?? ""}
                onChange={(e) => setEditing({ ...editing, topics: e.target.value })} /></div>
              <div><Label>Decisiones tomadas</Label><Textarea value={editing.decisions ?? ""}
                onChange={(e) => setEditing({ ...editing, decisions: e.target.value })} /></div>
              <div><Label>Pendientes</Label><Textarea value={editing.pending ?? ""}
                onChange={(e) => setEditing({ ...editing, pending: e.target.value })} /></div>
              <div><Label>Próximos pasos</Label><Textarea value={editing.next_steps ?? ""}
                onChange={(e) => setEditing({ ...editing, next_steps: e.target.value })} /></div>
            </div>
          )}
          <DialogFooter>
            <Button onClick={() => updateMeeting.mutate(editing)}
              className="bg-accent text-accent-foreground hover:bg-accent/90">Guardar</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}

function Block({ label, value }: { label: string; value: string | null }) {
  return (
    <div className="space-y-1">
      <div className="text-[10px] uppercase tracking-wider text-muted-foreground">{label}</div>
      <div className="text-sm whitespace-pre-wrap">{value || <span className="text-muted-foreground italic">—</span>}</div>
    </div>
  );
}
