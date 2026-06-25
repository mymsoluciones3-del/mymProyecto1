import { createFileRoute } from "@tanstack/react-router";
import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Checkbox } from "@/components/ui/checkbox";
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Pencil, Users } from "lucide-react";
import { toast } from "sonner";
import { useAuth, type AppRole } from "@/hooks/use-auth";

export const Route = createFileRoute("/_authenticated/equipo")({ component: TeamPage });

const ROLE_COLOR: Record<string, string> = {
  administrador: "bg-[color:var(--color-accent)]/15 text-[color:var(--color-accent)] border-[color:var(--color-accent)]/30",
  compras: "bg-[color:var(--color-chart-3)]/15 text-[color:var(--color-chart-3)]",
  ventas: "bg-[color:var(--color-success)]/15 text-[color:var(--color-success)]",
  operaciones: "bg-[color:var(--color-warning)]/20 text-[color:var(--color-warning-foreground)]",
};

const ALL_ROLES: AppRole[] = ["administrador", "compras", "ventas", "operaciones"];

function TeamPage() {
  const { isAdmin } = useAuth();
  const { data } = useQuery({
    queryKey: ["team"],
    queryFn: async () => {
      const [profiles, roles, tasks] = await Promise.all([
        supabase.from("profiles").select("*"),
        supabase.from("user_roles").select("user_id,role"),
        supabase.from("tasks").select("id,title,status,due_date,assignee_id"),
      ]);
      return { profiles: profiles.data ?? [], roles: roles.data ?? [], tasks: tasks.data ?? [] };
    },
  });

  const members = (data?.profiles ?? []).map((p) => ({
    ...p,
    roles: (data?.roles ?? []).filter((r) => r.user_id === p.id).map((r) => r.role),
    tasks: (data?.tasks ?? []).filter((t) => t.assignee_id === p.id),
  }));

  return (
    <div className="space-y-4">
      <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
        {members.map((m) => {
          const open = m.tasks.filter((t) => t.status !== "finalizado").length;
          return (
            <Card key={m.id}>
              <CardHeader>
                <div className="flex items-center gap-3">
                  <div className="size-12 rounded-full brand-gradient grid place-items-center text-white font-display text-lg font-bold">
                    {(m.full_name || m.email || "?").slice(0, 1).toUpperCase()}
                  </div>
                  <div className="flex-1 min-w-0">
                    <CardTitle className="text-base truncate">{m.full_name || m.email}</CardTitle>
                    <div className="text-xs text-muted-foreground truncate">{m.email}</div>
                    {m.area && <div className="text-[11px] text-muted-foreground truncate">Área: {m.area}</div>}
                  </div>
                  {isAdmin && <EditMemberDialog member={m} />}
                </div>
                <div className="flex flex-wrap gap-1.5 pt-2">
                  {m.roles.map((r) => (
                    <Badge key={r} variant="outline" className={ROLE_COLOR[r]}>{r}</Badge>
                  ))}
                  {m.roles.length === 0 && <Badge variant="outline" className="text-muted-foreground">Sin rol</Badge>}
                </div>
              </CardHeader>
              <CardContent className="space-y-2">
                <div className="flex justify-between text-sm">
                  <span className="text-muted-foreground">Tareas abiertas</span>
                  <span className="font-bold text-[color:var(--color-accent)]">{open}</span>
                </div>
                <div className="space-y-1 max-h-40 overflow-auto">
                  {m.tasks.slice(0, 4).map((t) => (
                    <div key={t.id} className="text-xs px-2 py-1.5 bg-secondary/40 rounded flex justify-between">
                      <span className="truncate">{t.title}</span>
                      <Badge variant="outline" className="text-[10px] ml-2 shrink-0">{t.status}</Badge>
                    </div>
                  ))}
                  {m.tasks.length === 0 && <p className="text-xs text-muted-foreground italic">Sin tareas asignadas.</p>}
                </div>
              </CardContent>
            </Card>
          );
        })}
        {members.length === 0 && (
          <Card className="col-span-full"><CardContent className="p-10 text-center text-muted-foreground flex flex-col items-center gap-2">
            <Users className="size-8" /> No hay miembros registrados todavía.
          </CardContent></Card>
        )}
      </div>
    </div>
  );
}

type MemberLite = {
  id: string;
  full_name: string | null;
  email: string | null;
  area: string | null;
  roles: AppRole[];
};

function EditMemberDialog({ member }: { member: MemberLite }) {
  const qc = useQueryClient();
  const [open, setOpen] = useState(false);
  const [fullName, setFullName] = useState(member.full_name ?? "");
  const [area, setArea] = useState(member.area ?? "");
  const [roles, setRoles] = useState<AppRole[]>(member.roles);

  const save = useMutation({
    mutationFn: async () => {
      const { error: pe } = await supabase
        .from("profiles")
        .update({ full_name: fullName || null, area: area || null })
        .eq("id", member.id);
      if (pe) throw pe;
      const { error: de } = await supabase.from("user_roles").delete().eq("user_id", member.id);
      if (de) throw de;
      if (roles.length) {
        const { error: ie } = await supabase
          .from("user_roles")
          .insert(roles.map((r) => ({ user_id: member.id, role: r })));
        if (ie) throw ie;
      }
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["team"] });
      toast.success("Usuario actualizado");
      setOpen(false);
    },
    onError: (e: Error) => toast.error(e.message),
  });

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <Button variant="ghost" size="icon" className="size-8 shrink-0" aria-label="Editar usuario">
          <Pencil className="size-4" />
        </Button>
      </DialogTrigger>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Editar {member.full_name || member.email}</DialogTitle>
        </DialogHeader>
        <div className="space-y-3">
          <div><Label>Nombre completo</Label><Input value={fullName} onChange={(e) => setFullName(e.target.value)} /></div>
          <div><Label>Área</Label><Input value={area} onChange={(e) => setArea(e.target.value)} /></div>
          <div>
            <Label className="mb-2 block">Roles</Label>
            <div className="grid grid-cols-2 gap-2">
              {ALL_ROLES.map((r) => (
                <label key={r} className="flex items-center gap-2 text-sm capitalize cursor-pointer">
                  <Checkbox
                    checked={roles.includes(r)}
                    onCheckedChange={(v) =>
                      setRoles((cur) => (v ? [...cur, r] : cur.filter((x) => x !== r)))
                    }
                  />
                  {r}
                </label>
              ))}
            </div>
          </div>
        </div>
        <DialogFooter>
          <Button onClick={() => save.mutate()} disabled={save.isPending}
            className="bg-accent text-accent-foreground hover:bg-accent/90">Guardar</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
