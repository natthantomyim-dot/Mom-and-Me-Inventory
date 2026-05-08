import { createFileRoute } from "@tanstack/react-router";
import { ProtectedLayout } from "@/components/ProtectedLayout";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from "@/components/ui/dialog";
import { Tabs, TabsList, TabsTrigger, TabsContent } from "@/components/ui/tabs";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { Badge } from "@/components/ui/badge";
import {
  Search, Plus, Pencil, Trash2, Copy, Phone, Facebook,
  Upload, Download, LayoutGrid, Table as TableIcon, TrendingUp, Clock,
} from "lucide-react";
import { useMemo, useRef, useState } from "react";
import { toast } from "sonner";
import { thb, fmtDate } from "@/lib/format";
import { useAuth } from "@/lib/auth";
import * as XLSX from "xlsx";

export const Route = createFileRoute("/customers")({
  component: () => <ProtectedLayout><Customers /></ProtectedLayout>,
});

interface Customer {
  id: string;
  customer_code: string;
  first_name: string;
  last_name: string | null;
  facebook_name: string | null;
  phone: string | null;
  address: string | null;
  province: string | null;
  postal_code: string | null;
  note: string | null;
  created_at: string;
  updated_at: string;
}

type FormState = Omit<Customer, "id" | "customer_code" | "created_at" | "updated_at"> & { id?: string };

const empty: FormState = {
  first_name: "", last_name: "", facebook_name: "", phone: "",
  address: "", province: "", postal_code: "", note: "",
};

function Customers() {
  const qc = useQueryClient();
  const { isAdmin } = useAuth();
  const [search, setSearch] = useState("");
  const [view, setView] = useState<"table" | "card">("table");
  const [open, setOpen] = useState(false);
  const [form, setForm] = useState<FormState>(empty);
  const [busy, setBusy] = useState(false);
  const [historyOf, setHistoryOf] = useState<Customer | null>(null);
  const fileRef = useRef<HTMLInputElement>(null);

  const { data: customers = [], isLoading } = useQuery({
    queryKey: ["customers"],
    queryFn: async () => {
      const { data, error } = await supabase.from("customers").select("*").order("created_at", { ascending: false });
      if (error) throw error;
      return data as Customer[];
    },
  });

  const { data: salesAgg = [] } = useQuery({
    queryKey: ["customer-sales-agg"],
    queryFn: async () => {
      const { data } = await supabase.from("sales").select("customer_id,total,sale_date").not("customer_id", "is", null);
      return data ?? [];
    },
  });

  const aggMap = useMemo(() => {
    const m = new Map<string, { total: number; orders: number; last: string }>();
    for (const s of salesAgg as any[]) {
      if (!s.customer_id) continue;
      const cur = m.get(s.customer_id) ?? { total: 0, orders: 0, last: "" };
      cur.total += Number(s.total ?? 0);
      cur.orders += 1;
      if (!cur.last || s.sale_date > cur.last) cur.last = s.sale_date;
      m.set(s.customer_id, cur);
    }
    return m;
  }, [salesAgg]);

  const filtered = useMemo(() => {
    if (!search.trim()) return customers;
    const s = search.toLowerCase();
    return customers.filter((c) =>
      c.first_name.toLowerCase().includes(s) ||
      (c.last_name ?? "").toLowerCase().includes(s) ||
      (c.phone ?? "").toLowerCase().includes(s) ||
      (c.facebook_name ?? "").toLowerCase().includes(s) ||
      c.customer_code.toLowerCase().includes(s)
    );
  }, [customers, search]);

  const topCustomers = useMemo(() => {
    return [...customers]
      .map((c) => ({ ...c, agg: aggMap.get(c.id) }))
      .filter((c) => c.agg)
      .sort((a, b) => (b.agg!.total) - (a.agg!.total))
      .slice(0, 5);
  }, [customers, aggMap]);

  const recentCustomers = useMemo(() => {
    return [...customers]
      .map((c) => ({ ...c, agg: aggMap.get(c.id) }))
      .filter((c) => c.agg?.last)
      .sort((a, b) => (a.agg!.last < b.agg!.last ? 1 : -1))
      .slice(0, 5);
  }, [customers, aggMap]);

  function openNew() { setForm(empty); setOpen(true); }
  function openEdit(c: Customer) {
    setForm({
      id: c.id, first_name: c.first_name, last_name: c.last_name ?? "",
      facebook_name: c.facebook_name ?? "", phone: c.phone ?? "",
      address: c.address ?? "", province: c.province ?? "",
      postal_code: c.postal_code ?? "", note: c.note ?? "",
    });
    setOpen(true);
  }

  async function save() {
    if (!form.first_name.trim()) return toast.error("กรุณากรอกชื่อ");
    setBusy(true);
    const payload = {
      first_name: form.first_name.trim(),
      last_name: form.last_name?.trim() || null,
      facebook_name: form.facebook_name?.trim() || null,
      phone: form.phone?.trim() || null,
      address: form.address?.trim() || null,
      province: form.province?.trim() || null,
      postal_code: form.postal_code?.trim() || null,
      note: form.note?.trim() || null,
    };
    const { error } = form.id
      ? await supabase.from("customers").update(payload).eq("id", form.id)
      : await supabase.from("customers").insert({ ...payload, customer_code: "" });
    setBusy(false);
    if (error) {
      if (error.message.includes("customers_phone_key")) return toast.error("เบอร์โทรนี้มีลูกค้าอยู่แล้ว");
      return toast.error(error.message);
    }
    toast.success(form.id ? "อัปเดตข้อมูลแล้ว" : "เพิ่มลูกค้าแล้ว");
    setOpen(false);
    qc.invalidateQueries({ queryKey: ["customers"] });
  }

  async function remove(c: Customer) {
    if (!confirm(`ลบลูกค้า ${c.first_name}?`)) return;
    const { error } = await supabase.from("customers").delete().eq("id", c.id);
    if (error) return toast.error(error.message);
    toast.success("ลบแล้ว");
    qc.invalidateQueries({ queryKey: ["customers"] });
  }

  function copy(text: string | null, label: string) {
    if (!text) return;
    navigator.clipboard.writeText(text);
    toast.success(`คัดลอก${label}แล้ว`);
  }

  function exportExcel() {
    const rows = customers.map((c) => ({
      รหัส: c.customer_code, ชื่อ: c.first_name, นามสกุล: c.last_name ?? "",
      Facebook: c.facebook_name ?? "", เบอร์โทร: c.phone ?? "",
      ที่อยู่: c.address ?? "", จังหวัด: c.province ?? "",
      รหัสไปรษณีย์: c.postal_code ?? "", หมายเหตุ: c.note ?? "",
    }));
    const ws = XLSX.utils.json_to_sheet(rows);
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws, "Customers");
    XLSX.writeFile(wb, `customers-${new Date().toISOString().slice(0, 10)}.xlsx`);
  }

  async function importExcel(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    const buf = await file.arrayBuffer();
    const wb = XLSX.read(buf);
    const rows = XLSX.utils.sheet_to_json<any>(wb.Sheets[wb.SheetNames[0]]);
    const records = rows.map((r) => ({
      first_name: String(r["ชื่อ"] ?? r["first_name"] ?? "").trim(),
      last_name: String(r["นามสกุล"] ?? r["last_name"] ?? "").trim() || null,
      facebook_name: String(r["Facebook"] ?? r["facebook_name"] ?? "").trim() || null,
      phone: String(r["เบอร์โทร"] ?? r["phone"] ?? "").trim() || null,
      address: String(r["ที่อยู่"] ?? r["address"] ?? "").trim() || null,
      province: String(r["จังหวัด"] ?? r["province"] ?? "").trim() || null,
      postal_code: String(r["รหัสไปรษณีย์"] ?? r["postal_code"] ?? "").trim() || null,
      note: String(r["หมายเหตุ"] ?? r["note"] ?? "").trim() || null,
    })).filter((r) => r.first_name).map((r) => ({ ...r, customer_code: "" }));
    if (records.length === 0) return toast.error("ไม่มีข้อมูลในไฟล์");
    const { error } = await supabase.from("customers").insert(records);
    if (error) return toast.error(error.message);
    toast.success(`นำเข้า ${records.length} รายการแล้ว`);
    qc.invalidateQueries({ queryKey: ["customers"] });
    if (fileRef.current) fileRef.current.value = "";
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl md:text-3xl font-semibold">ลูกค้า</h1>
          <p className="text-sm text-muted-foreground mt-1">{customers.length.toLocaleString()} รายชื่อ</p>
        </div>
        <div className="flex flex-wrap gap-2">
          <input ref={fileRef} type="file" accept=".xlsx,.xls" hidden onChange={importExcel} />
          <Button variant="outline" size="sm" onClick={() => fileRef.current?.click()}>
            <Upload className="size-4" /> นำเข้า
          </Button>
          <Button variant="outline" size="sm" onClick={exportExcel}>
            <Download className="size-4" /> ส่งออก
          </Button>
          <Button size="sm" onClick={openNew}><Plus className="size-4" /> เพิ่มลูกค้า</Button>
        </div>
      </div>

      {/* Top + Recent */}
      <div className="grid md:grid-cols-2 gap-4">
        <Card className="p-5">
          <div className="flex items-center gap-2 mb-3">
            <TrendingUp className="size-4 text-primary" />
            <h3 className="font-medium">ลูกค้าซื้อบ่อย</h3>
          </div>
          {topCustomers.length === 0 ? (
            <p className="text-sm text-muted-foreground">ยังไม่มีข้อมูล</p>
          ) : (
            <div className="space-y-2">
              {topCustomers.map((c) => (
                <button key={c.id} onClick={() => setHistoryOf(c)} className="w-full flex items-center justify-between p-2 rounded-lg hover:bg-accent transition-colors">
                  <div className="flex items-center gap-3 min-w-0">
                    <Avatar className="size-9"><AvatarFallback>{c.first_name[0]}</AvatarFallback></Avatar>
                    <div className="text-left min-w-0">
                      <div className="text-sm font-medium truncate">{c.first_name} {c.last_name}</div>
                      <div className="text-xs text-muted-foreground">{c.agg!.orders} ออเดอร์</div>
                    </div>
                  </div>
                  <span className="text-sm font-semibold shrink-0">{thb(c.agg!.total)}</span>
                </button>
              ))}
            </div>
          )}
        </Card>
        <Card className="p-5">
          <div className="flex items-center gap-2 mb-3">
            <Clock className="size-4 text-primary" />
            <h3 className="font-medium">ลูกค้าล่าสุด</h3>
          </div>
          {recentCustomers.length === 0 ? (
            <p className="text-sm text-muted-foreground">ยังไม่มีข้อมูล</p>
          ) : (
            <div className="space-y-2">
              {recentCustomers.map((c) => (
                <button key={c.id} onClick={() => setHistoryOf(c)} className="w-full flex items-center justify-between p-2 rounded-lg hover:bg-accent transition-colors">
                  <div className="flex items-center gap-3 min-w-0">
                    <Avatar className="size-9"><AvatarFallback>{c.first_name[0]}</AvatarFallback></Avatar>
                    <div className="text-left min-w-0">
                      <div className="text-sm font-medium truncate">{c.first_name} {c.last_name}</div>
                      <div className="text-xs text-muted-foreground">{fmtDate(c.agg!.last)}</div>
                    </div>
                  </div>
                  <span className="text-sm font-semibold shrink-0">{thb(c.agg!.total)}</span>
                </button>
              ))}
            </div>
          )}
        </Card>
      </div>

      {/* Search + view toggle */}
      <Card className="p-4">
        <div className="flex flex-wrap items-center gap-3">
          <div className="relative flex-1 min-w-[200px]">
            <Search className="size-4 absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground" />
            <Input className="pl-9" placeholder="ค้นหาด้วยชื่อ เบอร์โทร หรือ Facebook..." value={search} onChange={(e) => setSearch(e.target.value)} />
          </div>
          <Tabs value={view} onValueChange={(v: any) => setView(v)}>
            <TabsList>
              <TabsTrigger value="table"><TableIcon className="size-4" /></TabsTrigger>
              <TabsTrigger value="card"><LayoutGrid className="size-4" /></TabsTrigger>
            </TabsList>
          </Tabs>
        </div>
      </Card>

      {isLoading ? (
        <p className="text-sm text-muted-foreground">กำลังโหลด...</p>
      ) : view === "table" ? (
        <Card className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead className="text-xs text-muted-foreground border-b border-border bg-muted/30">
              <tr>
                <th className="text-left p-3">รหัส</th>
                <th className="text-left p-3">ชื่อ</th>
                <th className="text-left p-3">เบอร์โทร</th>
                <th className="text-left p-3">Facebook</th>
                <th className="text-left p-3">จังหวัด</th>
                <th className="text-right p-3">ยอดซื้อรวม</th>
                <th className="text-right p-3">ออเดอร์</th>
                <th className="w-32"></th>
              </tr>
            </thead>
            <tbody>
              {filtered.length === 0 && <tr><td colSpan={8} className="text-center py-8 text-muted-foreground">ไม่พบข้อมูล</td></tr>}
              {filtered.map((c) => {
                const a = aggMap.get(c.id);
                return (
                  <tr key={c.id} className="border-b border-border last:border-0 hover:bg-accent/40">
                    <td className="p-3 font-mono text-xs">{c.customer_code}</td>
                    <td className="p-3">
                      <button className="font-medium hover:underline" onClick={() => setHistoryOf(c)}>
                        {c.first_name} {c.last_name}
                      </button>
                    </td>
                    <td className="p-3">
                      {c.phone ? (
                        <div className="flex items-center gap-1">
                          <a href={`tel:${c.phone}`} className="hover:underline">{c.phone}</a>
                          <button onClick={() => copy(c.phone, "เบอร์")} className="text-muted-foreground hover:text-foreground"><Copy className="size-3" /></button>
                        </div>
                      ) : "—"}
                    </td>
                    <td className="p-3">
                      {c.facebook_name ? (
                        <a href={`https://facebook.com/${encodeURIComponent(c.facebook_name)}`} target="_blank" rel="noreferrer" className="flex items-center gap-1 hover:underline">
                          <Facebook className="size-3" /> {c.facebook_name}
                        </a>
                      ) : "—"}
                    </td>
                    <td className="p-3">{c.province ?? "—"}</td>
                    <td className="p-3 text-right font-medium">{a ? thb(a.total) : "—"}</td>
                    <td className="p-3 text-right">{a?.orders ?? 0}</td>
                    <td className="p-3 text-right">
                      <Button variant="ghost" size="icon" onClick={() => openEdit(c)}><Pencil className="size-4" /></Button>
                      {isAdmin && <Button variant="ghost" size="icon" onClick={() => remove(c)}><Trash2 className="size-4" /></Button>}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </Card>
      ) : (
        <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {filtered.map((c) => {
            const a = aggMap.get(c.id);
            return (
              <Card key={c.id} className="p-4 space-y-3">
                <div className="flex items-start gap-3">
                  <Avatar className="size-12"><AvatarFallback className="text-base">{c.first_name[0]}</AvatarFallback></Avatar>
                  <div className="flex-1 min-w-0">
                    <button onClick={() => setHistoryOf(c)} className="font-medium hover:underline truncate block w-full text-left">
                      {c.first_name} {c.last_name}
                    </button>
                    <div className="text-xs text-muted-foreground font-mono">{c.customer_code}</div>
                  </div>
                  <Badge variant="secondary">{a?.orders ?? 0} ออเดอร์</Badge>
                </div>
                <div className="space-y-1.5 text-sm">
                  {c.phone && (
                    <div className="flex items-center justify-between">
                      <a href={`tel:${c.phone}`} className="flex items-center gap-2 hover:underline"><Phone className="size-3" /> {c.phone}</a>
                      <button onClick={() => copy(c.phone, "เบอร์")} className="text-muted-foreground"><Copy className="size-3" /></button>
                    </div>
                  )}
                  {c.facebook_name && (
                    <a href={`https://facebook.com/${encodeURIComponent(c.facebook_name)}`} target="_blank" rel="noreferrer" className="flex items-center gap-2 hover:underline">
                      <Facebook className="size-3" /> {c.facebook_name}
                    </a>
                  )}
                  {c.address && (
                    <div className="flex items-start justify-between gap-2 text-muted-foreground">
                      <span className="line-clamp-2">{c.address}</span>
                      <button onClick={() => copy([c.address, c.province, c.postal_code].filter(Boolean).join(" "), "ที่อยู่")}><Copy className="size-3" /></button>
                    </div>
                  )}
                </div>
                <div className="flex items-center justify-between pt-2 border-t border-border">
                  <span className="text-xs text-muted-foreground">ยอดรวม</span>
                  <span className="font-semibold">{a ? thb(a.total) : "—"}</span>
                </div>
                <div className="flex gap-2">
                  <Button variant="outline" size="sm" className="flex-1" onClick={() => openEdit(c)}><Pencil className="size-3" /> แก้ไข</Button>
                  {isAdmin && <Button variant="outline" size="sm" onClick={() => remove(c)}><Trash2 className="size-3" /></Button>}
                </div>
              </Card>
            );
          })}
        </div>
      )}

      {/* Form dialog */}
      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent className="max-w-2xl">
          <DialogHeader><DialogTitle>{form.id ? "แก้ไขลูกค้า" : "เพิ่มลูกค้าใหม่"}</DialogTitle></DialogHeader>
          <div className="grid sm:grid-cols-2 gap-3">
            <Field label="ชื่อ *" value={form.first_name} onChange={(v) => setForm({ ...form, first_name: v })} />
            <Field label="นามสกุล" value={form.last_name ?? ""} onChange={(v) => setForm({ ...form, last_name: v })} />
            <Field label="ชื่อ Facebook" value={form.facebook_name ?? ""} onChange={(v) => setForm({ ...form, facebook_name: v })} />
            <Field label="เบอร์โทรศัพท์" value={form.phone ?? ""} onChange={(v) => setForm({ ...form, phone: v })} />
            <div className="sm:col-span-2 space-y-1.5">
              <Label className="text-xs">ที่อยู่</Label>
              <Textarea rows={2} value={form.address ?? ""} onChange={(e) => setForm({ ...form, address: e.target.value })} />
            </div>
            <Field label="จังหวัด" value={form.province ?? ""} onChange={(v) => setForm({ ...form, province: v })} />
            <Field label="รหัสไปรษณีย์" value={form.postal_code ?? ""} onChange={(v) => setForm({ ...form, postal_code: v })} />
            <div className="sm:col-span-2 space-y-1.5">
              <Label className="text-xs">หมายเหตุ</Label>
              <Textarea rows={2} value={form.note ?? ""} onChange={(e) => setForm({ ...form, note: e.target.value })} />
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setOpen(false)}>ยกเลิก</Button>
            <Button onClick={save} disabled={busy}>{busy ? "กำลังบันทึก..." : "บันทึก"}</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* History dialog */}
      <CustomerHistoryDialog customer={historyOf} onClose={() => setHistoryOf(null)} />
    </div>
  );
}

function Field({ label, value, onChange }: { label: string; value: string; onChange: (v: string) => void }) {
  return (
    <div className="space-y-1.5">
      <Label className="text-xs">{label}</Label>
      <Input value={value} onChange={(e) => onChange(e.target.value)} />
    </div>
  );
}

function CustomerHistoryDialog({ customer, onClose }: { customer: Customer | null; onClose: () => void }) {
  const { data: sales = [] } = useQuery({
    enabled: !!customer,
    queryKey: ["customer-sales", customer?.id],
    queryFn: async () => {
      const { data } = await supabase.from("sales").select("id,doc_no,sale_date,total,status,payment_status").eq("customer_id", customer!.id).order("sale_date", { ascending: false });
      return data ?? [];
    },
  });

  const totalSpent = sales.reduce((s: number, r: any) => s + Number(r.total ?? 0), 0);

  return (
    <Dialog open={!!customer} onOpenChange={(o) => !o && onClose()}>
      <DialogContent className="max-w-2xl">
        {customer && (
          <>
            <DialogHeader>
              <DialogTitle className="flex items-center gap-3">
                <Avatar className="size-10"><AvatarFallback>{customer.first_name[0]}</AvatarFallback></Avatar>
                <div>
                  <div>{customer.first_name} {customer.last_name}</div>
                  <div className="text-xs text-muted-foreground font-mono font-normal">{customer.customer_code}</div>
                </div>
              </DialogTitle>
            </DialogHeader>
            <div className="grid grid-cols-2 gap-3">
              <Stat label="ยอดซื้อรวม" value={thb(totalSpent)} />
              <Stat label="จำนวนออเดอร์" value={`${sales.length} รายการ`} />
            </div>
            <div className="max-h-80 overflow-y-auto border border-border rounded-lg">
              <table className="w-full text-sm">
                <thead className="text-xs text-muted-foreground bg-muted/40 sticky top-0">
                  <tr>
                    <th className="text-left p-2">เลขเอกสาร</th>
                    <th className="text-left p-2">วันที่</th>
                    <th className="text-right p-2">ยอด</th>
                    <th className="text-center p-2">สถานะ</th>
                  </tr>
                </thead>
                <tbody>
                  {sales.length === 0 && <tr><td colSpan={4} className="text-center py-6 text-muted-foreground">ยังไม่มีประวัติการซื้อ</td></tr>}
                  {sales.map((s: any) => (
                    <tr key={s.id} className="border-t border-border">
                      <td className="p-2 font-mono text-xs">{s.doc_no}</td>
                      <td className="p-2">{fmtDate(s.sale_date)}</td>
                      <td className="p-2 text-right font-medium">{thb(Number(s.total))}</td>
                      <td className="p-2 text-center"><Badge variant={s.status === "completed" ? "default" : "secondary"}>{s.status}</Badge></td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </>
        )}
      </DialogContent>
    </Dialog>
  );
}

function Stat({ label, value }: { label: string; value: string }) {
  return (
    <div className="p-3 rounded-lg bg-accent/40">
      <div className="text-xs text-muted-foreground">{label}</div>
      <div className="text-lg font-semibold mt-0.5">{value}</div>
    </div>
  );
}
