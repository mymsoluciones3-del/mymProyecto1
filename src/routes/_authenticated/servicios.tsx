import { createFileRoute } from "@tanstack/react-router";
import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { Switch } from "@/components/ui/switch";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger, DialogFooter } from "@/components/ui/dialog";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Wrench, Plus, Zap, Hammer, Snowflake, Refrigerator, Wind } from "lucide-react";
import { toast } from "sonner";

const ICONS: Record<string, React.ElementType> = {
  Electricidad: Zap, Reformas: Hammer,
  "Reparación de electrodomésticos": Refrigerator,
  "Instalación de aires acondicionados": Wind,
  "Reparación de heladeras": Snowflake,
};

export const Route = createFileRoute("/_authenticated/servicios")({ component: ServicesPage });

function ServicesPage() {
  const qc = useQueryClient();
  const [open, setOpen] = useState(false);
  const [draft, setDraft] = useState({ name: "", description: "", estimated_price: "", responsible_id: "" });

  const { data: services } = useQuery({
    queryKey: ["services"],
    queryFn: async () => (await supabase.from("services").select("*").order("name")).data ?? [],
  });
  const { data: people } = useQuery({
    queryKey: ["profiles-min"],
    queryFn: async () => (await supabase.from("profiles").select("id,full_name,email")).data ?? [],
  });

  const create = useMutation({
    mutationFn: async () => {
      const { error } = await supabase.from("services").insert({
        name: draft.name, description: draft.description || null,
        estimated_price: draft.estimated_price ? Number(draft.estimated_price) : null,
        responsible_id: draft.responsible_id || null,
      });
      if (error) throw error;
    },
    onSuccess: () => { qc.invalidateQueries({ queryKey: ["services"] }); toast.success("Servicio creado"); setOpen(false); setDraft({ name: "", description: "", estimated_price: "", responsible_id: "" }); },
    onError: (e) => toast.error(e.message),
  });

  const toggle = useMutation({
    mutationFn: async (p: { id: string; active: boolean }) => {
      const { error } = await supabase.from("services").update({ active: p.active }).eq("id", p.id);
      if (error) throw error;
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: ["services"] }),
  });

  return (
    <div className="space-y-4">
      <div className="flex justify-between items-center">
        <p className="text-sm text-muted-foreground">Catálogo de servicios técnicos.</p>
        <Dialog open={open} onOpenChange={setOpen}>
          <DialogTrigger asChild>
            <Button className="bg-accent text-accent-foreground hover:bg-accent/90"><Plus className="size-4 mr-1.5" /> Nuevo servicio</Button>
          </DialogTrigger>
          <DialogContent>
            <DialogHeader><DialogTitle>Nuevo servicio</DialogTitle></DialogHeader>
            <div className="space-y-3">
              <div><Label>Nombre</Label><Input value={draft.name} onChange={(e) => setDraft({ ...draft, name: e.target.value })} /></div>
              <div><Label>Descripción</Label><Textarea value={draft.description} onChange={(e) => setDraft({ ...draft, description: e.target.value })} /></div>
              <div><Label>Precio estimado</Label><Input type="number" value={draft.estimated_price} onChange={(e) => setDraft({ ...draft, estimated_price: e.target.value })} /></div>
              <div>
                <Label>Responsable</Label>
                <Select value={draft.responsible_id} onValueChange={(v) => setDraft({ ...draft, responsible_id: v })}>
                  <SelectTrigger><SelectValue placeholder="—" /></SelectTrigger>
                  <SelectContent>{(people ?? []).map((p) => <SelectItem key={p.id} value={p.id}>{p.full_name || p.email}</SelectItem>)}</SelectContent>
                </Select>
              </div>
            </div>
            <DialogFooter><Button disabled={!draft.name} onClick={() => create.mutate()} className="bg-accent text-accent-foreground hover:bg-accent/90">Crear</Button></DialogFooter>
          </DialogContent>
        </Dialog>
      </div>

      <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
        {(services ?? []).map((s) => {
          const Icon = ICONS[s.name] || Wrench;
          return (
            <Card key={s.id} className="hover:shadow-md transition-shadow">
              <CardContent className="p-5 space-y-3">
                <div className="flex items-start justify-between gap-3">
                  <div className="flex items-center gap-3">
                    <div className="size-11 rounded-lg accent-gradient grid place-items-center text-white shadow-sm"><Icon className="size-5" /></div>
                    <div>
                      <div className="font-display font-semibold">{s.name}</div>
                      <Badge variant="outline" className={s.active ? "text-[color:var(--color-success)] border-[color:var(--color-success)]/30 bg-[color:var(--color-success)]/10" : "bg-muted"}>
                        {s.active ? "Activo" : "Inactivo"}
                      </Badge>
                    </div>
                  </div>
                  <Switch checked={s.active} onCheckedChange={(v) => toggle.mutate({ id: s.id, active: v })} />
                </div>
                {s.description && <p className="text-sm text-muted-foreground">{s.description}</p>}
                <div className="flex items-center justify-between pt-2 border-t border-border">
                  <div className="text-xs text-muted-foreground">Precio estimado</div>
                  <div className="font-display text-lg font-bold text-[color:var(--color-accent)]">
                    {s.estimated_price ? `$${Number(s.estimated_price).toLocaleString("es-AR")}` : "A consultar"}
                  </div>
                </div>
              </CardContent>
            </Card>
          );
        })}
      </div>
    </div>
  );
}
