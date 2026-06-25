import { createFileRoute } from "@tanstack/react-router";
import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger, DialogFooter } from "@/components/ui/dialog";
import { Package, Plus, Upload, Search, Tags, Truck } from "lucide-react";
import { toast } from "sonner";
import * as XLSX from "xlsx";

export const Route = createFileRoute("/_authenticated/productos")({ component: ProductsPage });

function ProductsPage() {
  const qc = useQueryClient();
  const [q, setQ] = useState("");
  const [open, setOpen] = useState(false);
  const [draft, setDraft] = useState({
    name: "", category: "", supplier: "", description: "",
    published_price: "", sale_price: "", product_url: "", stock: "", image_url: "",
  });

  const { data: products } = useQuery({
    queryKey: ["products"],
    queryFn: async () => (await supabase.from("products").select("*").order("name")).data ?? [],
  });

  const filtered = (products ?? []).filter(
    (p) => !q || p.name.toLowerCase().includes(q.toLowerCase()) || (p.category ?? "").toLowerCase().includes(q.toLowerCase())
  );
  const categories = [...new Set((products ?? []).map((p) => p.category).filter(Boolean))];
  const suppliers = [...new Set((products ?? []).map((p) => p.supplier).filter(Boolean))];

  const create = useMutation({
    mutationFn: async () => {
      const sale = draft.sale_price ? Number(draft.sale_price) : null;
      const { error } = await supabase.from("products").insert({
        name: draft.name,
        category: draft.category || null,
        supplier: draft.supplier || null,
        description: draft.description || null,
        published_price: draft.published_price ? Number(draft.published_price) : null,
        sale_price: sale,
        price: sale,
        product_url: draft.product_url || null,
        stock: draft.stock ? Number(draft.stock) : 0,
        image_url: draft.image_url || null,
      });
      if (error) throw error;
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["products"] });
      toast.success("Producto creado");
      setOpen(false);
      setDraft({ name: "", category: "", supplier: "", description: "", published_price: "", sale_price: "", product_url: "", stock: "", image_url: "" });
    },
    onError: (e) => toast.error(e.message),
  });

  const importFile = async (file: File) => {
    try {
      const buf = await file.arrayBuffer();
      const wb = XLSX.read(buf, { type: "array" });
      const sheet = wb.Sheets[wb.SheetNames[0]];
      const rows = XLSX.utils.sheet_to_json<Record<string, unknown>>(sheet, { defval: null });
      const norm = (s: string) => s.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "").trim();
      const pick = (row: Record<string, unknown>, keys: string[]) => {
        for (const k of Object.keys(row)) {
          if (keys.includes(norm(k))) return row[k];
        }
        return null;
      };
      const toNum = (v: unknown) => {
        if (v === null || v === undefined || v === "") return null;
        const n = Number(String(v).replace(/[^0-9.,-]/g, "").replace(/\.(?=\d{3}(\D|$))/g, "").replace(",", "."));
        return isNaN(n) ? null : n;
      };
      const records = rows.map((r) => {
        const sale = toNum(pick(r, ["precio de venta", "precio venta", "sale price"]));
        return {
          category: (pick(r, ["categoria", "category"]) as string) ?? null,
          name: (pick(r, ["nombre del producto", "nombre", "producto", "name"]) as string) ?? "",
          description: (pick(r, ["descripcion", "description"]) as string) ?? null,
          published_price: toNum(pick(r, ["precio publicado", "published price"])),
          sale_price: sale,
          price: sale,
          product_url: (pick(r, ["url del producto", "url", "product url"]) as string) ?? null,
          supplier: (pick(r, ["nombre del proveedor", "proveedor", "supplier"]) as string) ?? null,
        };
      }).filter((r) => r.name);
      if (records.length === 0) return toast.error("Archivo vacío o sin columna 'Nombre del Producto'");
      const { error } = await supabase.from("products").insert(records);
      if (error) return toast.error(error.message);
      toast.success(`${records.length} productos importados`);
      qc.invalidateQueries({ queryKey: ["products"] });
    } catch (e) {
      toast.error(`Error al importar: ${(e as Error).message}`);
    }
  };

  return (
    <div className="space-y-4">
      <div className="grid gap-4 sm:grid-cols-3">
        <StatCard icon={Package} label="Productos" value={String((products ?? []).length)} />
        <StatCard icon={Tags} label="Categorías" value={String(categories.length)} />
        <StatCard icon={Truck} label="Proveedores" value={String(suppliers.length)} />
      </div>

      <div className="flex flex-wrap gap-2 items-center">
        <div className="relative flex-1 min-w-[200px]">
          <Search className="size-4 absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground" />
          <Input className="pl-9" placeholder="Buscar producto o categoría..." value={q} onChange={(e) => setQ(e.target.value)} />
        </div>
        <label className="inline-flex">
          <input type="file" accept=".xlsx,.xls,.csv" className="hidden" onChange={(e) => e.target.files?.[0] && importFile(e.target.files[0])} />
          <Button asChild variant="outline"><span><Upload className="size-4 mr-1.5" /> Importar Excel/CSV</span></Button>
        </label>
        <Dialog open={open} onOpenChange={setOpen}>
          <DialogTrigger asChild>
            <Button className="bg-accent text-accent-foreground hover:bg-accent/90"><Plus className="size-4 mr-1.5" /> Nuevo</Button>
          </DialogTrigger>
          <DialogContent>
            <DialogHeader><DialogTitle>Nuevo producto</DialogTitle></DialogHeader>
            <div className="grid gap-3 sm:grid-cols-2">
              <div className="sm:col-span-2"><Label>Nombre del Producto</Label><Input value={draft.name} onChange={(e) => setDraft({ ...draft, name: e.target.value })} /></div>
              <div><Label>Categoría</Label><Input value={draft.category} onChange={(e) => setDraft({ ...draft, category: e.target.value })} /></div>
              <div><Label>Proveedor</Label><Input value={draft.supplier} onChange={(e) => setDraft({ ...draft, supplier: e.target.value })} /></div>
              <div className="sm:col-span-2"><Label>Descripción</Label><Input value={draft.description} onChange={(e) => setDraft({ ...draft, description: e.target.value })} /></div>
              <div><Label>Precio Publicado</Label><Input type="number" value={draft.published_price} onChange={(e) => setDraft({ ...draft, published_price: e.target.value })} /></div>
              <div><Label>Precio de Venta</Label><Input type="number" value={draft.sale_price} onChange={(e) => setDraft({ ...draft, sale_price: e.target.value })} /></div>
              <div className="sm:col-span-2"><Label>URL del Producto</Label><Input value={draft.product_url} onChange={(e) => setDraft({ ...draft, product_url: e.target.value })} /></div>
              <div><Label>Stock</Label><Input type="number" value={draft.stock} onChange={(e) => setDraft({ ...draft, stock: e.target.value })} /></div>
              <div><Label>URL imagen</Label><Input value={draft.image_url} onChange={(e) => setDraft({ ...draft, image_url: e.target.value })} /></div>
            </div>
            <DialogFooter><Button disabled={!draft.name} onClick={() => create.mutate()} className="bg-accent text-accent-foreground hover:bg-accent/90">Crear</Button></DialogFooter>
          </DialogContent>
        </Dialog>
      </div>

      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
        {filtered.map((p) => (
          <Card key={p.id} className="overflow-hidden hover:shadow-md transition-shadow">
            <div className="aspect-square bg-secondary/40 grid place-items-center overflow-hidden">
              {p.image_url ? (
                <img src={p.image_url} alt={p.name} className="size-full object-cover" />
              ) : (
                <Package className="size-12 text-muted-foreground/40" />
              )}
            </div>
            <CardContent className="p-3 space-y-1.5">
              <div className="text-sm font-medium line-clamp-2">
                {p.product_url ? (
                  <a href={p.product_url} target="_blank" rel="noreferrer" className="hover:underline">{p.name}</a>
                ) : p.name}
              </div>
              {p.description && <div className="text-xs text-muted-foreground line-clamp-2">{p.description}</div>}
              <div className="flex items-center justify-between">
                <Badge variant="outline" className="text-xs">{p.category || "—"}</Badge>
                <span className="font-display font-bold text-[color:var(--color-accent)]">
                  {(p.sale_price ?? p.price) ? `$${Number(p.sale_price ?? p.price).toLocaleString("es-AR")}` : "—"}
                </span>
              </div>
              {p.published_price && (p.published_price !== (p.sale_price ?? p.price)) && (
                <div className="text-[11px] text-muted-foreground">Publicado: ${Number(p.published_price).toLocaleString("es-AR")}</div>
              )}
              <div className="text-xs text-muted-foreground flex justify-between">
                <span>{p.supplier || "—"}</span>
                <span>Stock: {p.stock ?? 0}</span>
              </div>
            </CardContent>
          </Card>
        ))}
        {filtered.length === 0 && <p className="text-sm text-muted-foreground col-span-full text-center py-10">Sin productos.</p>}
      </div>
    </div>
  );
}

function StatCard({ icon: Icon, label, value }: { icon: React.ElementType; label: string; value: string }) {
  return (
    <Card><CardContent className="p-5 flex items-center gap-4">
      <div className="size-10 rounded-lg accent-gradient grid place-items-center text-white"><Icon className="size-5" /></div>
      <div><div className="text-xs uppercase tracking-wider text-muted-foreground">{label}</div><div className="font-display text-2xl font-bold">{value}</div></div>
    </CardContent></Card>
  );
}
