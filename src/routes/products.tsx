import { createFileRoute } from "@tanstack/react-router";
import { ProtectedLayout } from "@/components/ProtectedLayout";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger, DialogFooter } from "@/components/ui/dialog";
import { Plus, Search, Pencil, Trash2, Package as PackageIcon } from "lucide-react";
import { useState, useMemo } from "react";
import { thb, num } from "@/lib/format";
import { toast } from "sonner";
import { useAuth } from "@/lib/auth";
import { motion } from "framer-motion";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";

export const Route = createFileRoute("/products")({ component: () => <ProtectedLayout><Products /></ProtectedLayout> });

interface Product {
  id: string; sku: string | null; code: string | null; barcode: string | null; name: string;
  category: string | null; unit: string | null; price: number; cost: number;
  image_url: string | null; supplier_id: string | null; lot_number: string | null;
  stock: number; min_stock: number; location: string | null; note: string | null;
}

const empty = {
  sku: "", code: "", barcode: "", name: "", category: "", unit: "ชิ้น",
  price: 0, cost: 0, image_url: "", lot_number: "", min_stock: 0, location: "", note: "",
};

function Products() {
  const qc = useQueryClient();
  const { isAdmin } = useAuth();
  const [q, setQ] = useState("");
  const [cat, setCat] = useState<string>("all");
  const [open, setOpen] = useState(false);
  const [editing, setEditing] = useState<Product | null>(null);
  const [form, setForm] = useState<any>(empty);

  const { data: products = [] } = useQuery({
    queryKey: ["products"],
    queryFn: async () => {
      const { data, error } = await supabase.from("products").select("*").order("name");
      if (error) throw error;
      return data as Product[];
    },
  });

  const categories = useMemo(() => Array.from(new Set(products.map((p) => p.category).filter(Boolean))) as string[], [products]);
  const filtered = useMemo(() => products.filter((p) => {
    const matchQ = !q || p.name.toLowerCase().includes(q.toLowerCase()) || p.sku?.toLowerCase().includes(q.toLowerCase()) || p.code?.toLowerCase().includes(q.toLowerCase()) || p.barcode?.toLowerCase().includes(q.toLowerCase());
    const matchC = cat === "all" || p.category === cat;
    return matchQ && matchC;
  }), [products, q, cat]);

  function openNew() {
    setEditing(null); setForm(empty); setOpen(true);
  }
  function openEdit(p: Product) {
    setEditing(p);
    setForm({ ...p, image_url: p.image_url ?? "", category: p.category ?? "", note: p.note ?? "", location: p.location ?? "", lot_number: p.lot_number ?? "" });
    setOpen(true);
  }

  async function save() {
    if (!form.name) { toast.error("กรุณากรอกชื่อสินค้า"); return; }
    const payload: any = {
      sku: form.sku || null, code: form.code || null, barcode: form.barcode || null,
      name: form.name, category: form.category || null, unit: form.unit || "ชิ้น",
      price: Number(form.price) || 0, cost: Number(form.cost) || 0,
      image_url: form.image_url || null, lot_number: form.lot_number || null,
      min_stock: Number(form.min_stock) || 0, location: form.location || null, note: form.note || null,
    };
    if (editing) {
      const { error } = await supabase.from("products").update(payload).eq("id", editing.id);
      if (error) return toast.error(error.message);
      toast.success("บันทึกแล้ว");
    } else {
      const { error } = await supabase.from("products").insert({ ...payload, stock: 0 });
      if (error) return toast.error(error.message);
      toast.success("เพิ่มสินค้าแล้ว");
    }
    setOpen(false);
    qc.invalidateQueries({ queryKey: ["products"] });
  }

  async function remove(p: Product) {
    if (!confirm(`ลบสินค้า "${p.name}"?`)) return;
    const { error } = await supabase.from("products").delete().eq("id", p.id);
    if (error) return toast.error(error.message);
    toast.success("ลบแล้ว");
    qc.invalidateQueries({ queryKey: ["products"] });
  }

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl md:text-3xl font-semibold">สินค้า</h1>
          <p className="text-sm text-muted-foreground mt-1">จัดการรายการสินค้าทั้งหมด {products.length} รายการ</p>
        </div>
        <Dialog open={open} onOpenChange={setOpen}>
          <DialogTrigger asChild>
            <Button onClick={openNew}><Plus className="size-4 mr-2" />เพิ่มสินค้า</Button>
          </DialogTrigger>
          <DialogContent className="max-w-2xl max-h-[90vh] overflow-y-auto">
            <DialogHeader><DialogTitle>{editing ? "แก้ไขสินค้า" : "เพิ่มสินค้าใหม่"}</DialogTitle></DialogHeader>
            <div className="grid sm:grid-cols-2 gap-3">
              <Field label="ชื่อสินค้า *" v={form.name} on={(v) => setForm({ ...form, name: v })} />
              <Field label="รหัสสินค้า" v={form.code} on={(v) => setForm({ ...form, code: v })} />
              <Field label="SKU" v={form.sku} on={(v) => setForm({ ...form, sku: v })} />
              <Field label="Barcode" v={form.barcode} on={(v) => setForm({ ...form, barcode: v })} />
              <Field label="หมวดหมู่" v={form.category} on={(v) => setForm({ ...form, category: v })} />
              <Field label="หน่วยนับ" v={form.unit} on={(v) => setForm({ ...form, unit: v })} />
              <Field label="ราคาทุน" type="number" v={form.cost} on={(v) => setForm({ ...form, cost: v })} />
              <Field label="ราคาขาย" type="number" v={form.price} on={(v) => setForm({ ...form, price: v })} />
              <Field label="แจ้งเตือนเมื่อต่ำกว่า" type="number" v={form.min_stock} on={(v) => setForm({ ...form, min_stock: v })} />
              <Field label="ตำแหน่งจัดเก็บ" v={form.location} on={(v) => setForm({ ...form, location: v })} />
              <Field label="เลข Lot" v={form.lot_number} on={(v) => setForm({ ...form, lot_number: v })} />
              <Field label="URL รูปภาพ" v={form.image_url} on={(v) => setForm({ ...form, image_url: v })} />
              <div className="sm:col-span-2 space-y-2">
                <Label>หมายเหตุ</Label>
                <Textarea value={form.note} onChange={(e) => setForm({ ...form, note: e.target.value })} />
              </div>
            </div>
            <DialogFooter>
              <Button variant="outline" onClick={() => setOpen(false)}>ยกเลิก</Button>
              <Button onClick={save}>{editing ? "บันทึก" : "เพิ่ม"}</Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>
      </div>

      <Card className="p-3 md:p-4">
        <div className="flex flex-wrap gap-2">
          <div className="relative flex-1 min-w-[200px]">
            <Search className="size-4 absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground" />
            <Input className="pl-9" placeholder="ค้นหาสินค้า, SKU, รหัส, barcode..." value={q} onChange={(e) => setQ(e.target.value)} />
          </div>
          <Select value={cat} onValueChange={setCat}>
            <SelectTrigger className="w-44"><SelectValue /></SelectTrigger>
            <SelectContent>
              <SelectItem value="all">ทุกหมวดหมู่</SelectItem>
              {categories.map((c) => <SelectItem key={c} value={c}>{c}</SelectItem>)}
            </SelectContent>
          </Select>
        </div>
      </Card>

      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5 gap-3 md:gap-4">
        {filtered.map((p, i) => {
          const status = Number(p.stock) <= 0 ? "out" : Number(p.stock) <= Number(p.min_stock) ? "low" : "ok";
          return (
            <motion.div key={p.id} initial={{ opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: i * 0.02 }}>
              <Card className="overflow-hidden hover:shadow-elevated transition-all group">
                <div className="aspect-square bg-accent/40 grid place-items-center relative">
                  {p.image_url ? (
                    <img src={p.image_url} alt={p.name} className="w-full h-full object-cover" />
                  ) : (
                    <PackageIcon className="size-10 text-muted-foreground/40" />
                  )}
                  <div className={`absolute top-2 right-2 text-[10px] px-2 py-0.5 rounded-full font-medium ${
                    status === "out" ? "bg-destructive text-destructive-foreground" :
                    status === "low" ? "bg-warning/20 text-foreground border border-warning/40" :
                    "bg-success/15 text-foreground border border-success/30"
                  }`}>
                    {status === "out" ? "หมด" : status === "low" ? "ใกล้หมด" : "ปกติ"}
                  </div>
                </div>
                <div className="p-3">
                  <div className="text-sm font-medium truncate">{p.name}</div>
                  <div className="text-[11px] text-muted-foreground truncate">{p.sku || p.code || "—"}</div>
                  <div className="flex items-center justify-between mt-2">
                    <div className="text-sm font-semibold">{thb(Number(p.price))}</div>
                    <div className="text-xs text-muted-foreground">คงเหลือ {num(Number(p.stock))}</div>
                  </div>
                  <div className="flex gap-1 mt-3 opacity-0 group-hover:opacity-100 transition-opacity">
                    <Button size="sm" variant="outline" className="flex-1 h-8" onClick={() => openEdit(p)}>
                      <Pencil className="size-3" />
                    </Button>
                    {isAdmin && (
                      <Button size="sm" variant="outline" className="h-8" onClick={() => remove(p)}>
                        <Trash2 className="size-3" />
                      </Button>
                    )}
                  </div>
                </div>
              </Card>
            </motion.div>
          );
        })}
      </div>
      {filtered.length === 0 && (
        <Card className="p-12 text-center text-muted-foreground">
          <PackageIcon className="size-10 mx-auto mb-3 opacity-30" />
          ยังไม่มีสินค้า — เริ่มเพิ่มสินค้าใหม่
        </Card>
      )}
    </div>
  );
}

function Field({ label, v, on, type = "text" }: { label: string; v: any; on: (v: any) => void; type?: string }) {
  return (
    <div className="space-y-1.5">
      <Label className="text-xs">{label}</Label>
      <Input type={type} value={v ?? ""} onChange={(e) => on(type === "number" ? e.target.value : e.target.value)} />
    </div>
  );
}
