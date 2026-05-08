import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { ProtectedLayout } from "@/components/ProtectedLayout";
import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Trash2, Search } from "lucide-react";
import { useMemo, useState } from "react";
import { thb, num, genDocNo } from "@/lib/format";
import { toast } from "sonner";
import { useAuth } from "@/lib/auth";

export const Route = createFileRoute("/purchases/new")({ component: () => <ProtectedLayout><NewPurchase /></ProtectedLayout> });

interface Line { product_id: string; name: string; quantity: number; cost: number; stock: number; }

function NewPurchase() {
  const nav = useNavigate();
  const { user } = useAuth();
  const { data: products = [] } = useQuery({
    queryKey: ["products-min"],
    queryFn: async () => (await supabase.from("products").select("id,name,price,cost,stock,sku,code,barcode")).data ?? [],
  });

  const [docNo] = useState(() => genDocNo("P"));
  const [invoiceNo, setInvoiceNo] = useState("");
  const [note, setNote] = useState("");
  const [lines, setLines] = useState<Line[]>([]);
  const [search, setSearch] = useState("");
  const [busy, setBusy] = useState(false);

  const matches = useMemo(() => {
    if (!search) return [];
    const s = search.toLowerCase();
    return products.filter((p: any) =>
      p.name.toLowerCase().includes(s) || p.sku?.toLowerCase().includes(s) || p.code?.toLowerCase().includes(s) || p.barcode?.toLowerCase().includes(s)
    ).slice(0, 8);
  }, [products, search]);

  function addLine(p: any) {
    setLines((prev) => {
      const found = prev.find((l) => l.product_id === p.id);
      if (found) return prev.map((l) => l.product_id === p.id ? { ...l, quantity: l.quantity + 1 } : l);
      return [...prev, { product_id: p.id, name: p.name, quantity: 1, cost: Number(p.cost), stock: Number(p.stock) }];
    });
    setSearch("");
  }
  function update(idx: number, patch: Partial<Line>) {
    setLines((prev) => prev.map((l, i) => i === idx ? { ...l, ...patch } : l));
  }
  function remove(idx: number) { setLines((prev) => prev.filter((_, i) => i !== idx)); }

  const total = lines.reduce((s, l) => s + l.quantity * l.cost, 0);

  async function save() {
    if (lines.length === 0) return toast.error("กรุณาเพิ่มสินค้า");
    setBusy(true);
    const { data: pur, error } = await supabase.from("purchases").insert({
      doc_no: docNo, invoice_no: invoiceNo || null, total, note: note || null,
      created_by: user?.id ?? null,
    }).select().single();
    if (error) { setBusy(false); return toast.error(error.message); }

    const items = lines.map((l) => ({ purchase_id: pur.id, product_id: l.product_id, quantity: l.quantity, cost: l.cost }));
    const { error: e2 } = await supabase.from("purchase_items").insert(items);
    if (e2) { setBusy(false); return toast.error(e2.message); }

    for (const l of lines) {
      const newStock = l.stock + l.quantity;
      await supabase.from("products").update({ stock: newStock, cost: l.cost }).eq("id", l.product_id);
      await supabase.from("stock_movements").insert({
        product_id: l.product_id, movement_type: "purchase", quantity: l.quantity,
        before_qty: l.stock, after_qty: newStock, ref_id: pur.id,
        note: `ซื้อเข้า ${docNo}`, created_by: user?.id ?? null,
      });
    }
    setBusy(false);
    toast.success("รับสินค้าเข้าสต๊อกแล้ว");
    nav({ to: "/purchases" });
  }

  return (
    <div className="space-y-5">
      <div>
        <h1 className="text-2xl md:text-3xl font-semibold">รับสินค้าเข้าสต๊อก</h1>
        <p className="text-sm text-muted-foreground mt-1">เลขเอกสาร: <span className="font-mono">{docNo}</span></p>
      </div>

      <div className="grid lg:grid-cols-3 gap-4">
        <div className="lg:col-span-2 space-y-4">
          <Card className="p-5 space-y-3">
            <div className="grid sm:grid-cols-2 gap-3">
              <div className="space-y-1.5"><Label className="text-xs">เลข Invoice</Label><Input value={invoiceNo} onChange={(e) => setInvoiceNo(e.target.value)} /></div>
              <div className="space-y-1.5"><Label className="text-xs">หมายเหตุ</Label><Input value={note} onChange={(e) => setNote(e.target.value)} /></div>
            </div>
          </Card>

          <Card className="p-5 space-y-4">
            <h3 className="font-medium">รายการสินค้า</h3>
            <div className="relative">
              <Search className="size-4 absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground" />
              <Input className="pl-9" placeholder="ค้นหาหรือสแกน barcode..." value={search} onChange={(e) => setSearch(e.target.value)}
                onKeyDown={(e) => { if (e.key === "Enter" && matches[0]) { e.preventDefault(); addLine(matches[0]); } }} />
              {matches.length > 0 && (
                <div className="absolute z-10 mt-1 w-full bg-popover border border-border rounded-lg shadow-elevated max-h-64 overflow-y-auto">
                  {matches.map((p: any) => (
                    <button key={p.id} onClick={() => addLine(p)} className="w-full text-left px-3 py-2 hover:bg-accent text-sm border-b border-border last:border-0">
                      {p.name} <span className="text-xs text-muted-foreground">(คงเหลือ {num(p.stock)})</span>
                    </button>
                  ))}
                </div>
              )}
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead className="text-xs text-muted-foreground">
                  <tr><th className="text-left pb-2">สินค้า</th><th className="text-right pb-2 w-20">จำนวน</th><th className="text-right pb-2 w-28">ราคาทุน</th><th className="text-right pb-2 w-28">รวม</th><th className="w-8"></th></tr>
                </thead>
                <tbody>
                  {lines.length === 0 && <tr><td colSpan={5} className="text-center py-8 text-muted-foreground text-sm">ยังไม่มีสินค้า</td></tr>}
                  {lines.map((l, i) => (
                    <tr key={i} className="border-t border-border">
                      <td className="py-2">{l.name}</td>
                      <td><Input type="number" className="text-right h-9" value={l.quantity} onChange={(e) => update(i, { quantity: Number(e.target.value) || 0 })} /></td>
                      <td><Input type="number" className="text-right h-9" value={l.cost} onChange={(e) => update(i, { cost: Number(e.target.value) || 0 })} /></td>
                      <td className="text-right font-medium">{thb(l.quantity * l.cost)}</td>
                      <td><Button variant="ghost" size="icon" onClick={() => remove(i)}><Trash2 className="size-4" /></Button></td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </Card>
        </div>

        <Card className="p-5 space-y-3 h-fit">
          <h3 className="font-medium">สรุปยอดซื้อ</h3>
          <div className="flex justify-between text-base font-semibold border-t border-border pt-3">
            <span>รวมทั้งสิ้น</span><span>{thb(total)}</span>
          </div>
          <Button className="w-full" onClick={save} disabled={busy}>
            {busy ? "กำลังบันทึก..." : "บันทึกการซื้อ"}
          </Button>
        </Card>
      </div>
    </div>
  );
}
