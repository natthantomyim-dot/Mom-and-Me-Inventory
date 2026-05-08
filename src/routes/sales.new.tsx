import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { ProtectedLayout } from "@/components/ProtectedLayout";
import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { Command, CommandEmpty, CommandGroup, CommandInput, CommandItem, CommandList } from "@/components/ui/command";
import { Trash2, Plus, Search } from "lucide-react";
import { useMemo, useState } from "react";
import { thb, num, genDocNo } from "@/lib/format";
import { toast } from "sonner";
import { useAuth } from "@/lib/auth";

export const Route = createFileRoute("/sales/new")({ component: () => <ProtectedLayout><NewSale /></ProtectedLayout> });

interface Line { product_id: string; name: string; quantity: number; price: number; cost: number; discount: number; stock: number; }

function NewSale() {
  const nav = useNavigate();
  const { user } = useAuth();
  const { data: products = [] } = useQuery({
    queryKey: ["products-min"],
    queryFn: async () => (await supabase.from("products").select("id,name,price,cost,stock,sku,code,barcode")).data ?? [],
  });
  const { data: customers = [] } = useQuery({
    queryKey: ["customers-min"],
    queryFn: async () => (await supabase.from("customers").select("id,customer_code,first_name,last_name,phone,address,province,postal_code").order("first_name")).data ?? [],
  });

  const [docNo] = useState(() => genDocNo("S"));
  const [saleType, setSaleType] = useState<"normal" | "preorder">("normal");
  const [customerId, setCustomerId] = useState<string | null>(null);
  const [customerName, setCustomerName] = useState("");
  const [customerPhone, setCustomerPhone] = useState("");
  const [customerAddress, setCustomerAddress] = useState("");
  const [customerPickerOpen, setCustomerPickerOpen] = useState(false);
  const [channel, setChannel] = useState("Walk-in");
  const [shippingCompany, setShippingCompany] = useState("");
  const [trackingNumber, setTrackingNumber] = useState("");
  const [shippingFee, setShippingFee] = useState(0);
  const [paymentStatus, setPaymentStatus] = useState<"paid" | "unpaid">("unpaid");
  const [paymentMethod, setPaymentMethod] = useState("เงินสด");
  const [paymentNote, setPaymentNote] = useState("");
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
      return [...prev, { product_id: p.id, name: p.name, quantity: 1, price: Number(p.price), cost: Number(p.cost), discount: 0, stock: Number(p.stock) }];
    });
    setSearch("");
  }
  function update(idx: number, patch: Partial<Line>) {
    setLines((prev) => prev.map((l, i) => i === idx ? { ...l, ...patch } : l));
  }
  function remove(idx: number) { setLines((prev) => prev.filter((_, i) => i !== idx)); }

  const subtotal = lines.reduce((s, l) => s + l.quantity * l.price, 0);
  const discountTotal = lines.reduce((s, l) => s + l.discount, 0);
  const total = subtotal - discountTotal + Number(shippingFee || 0);

  async function save() {
    if (lines.length === 0) return toast.error("กรุณาเพิ่มสินค้า");
    if (saleType === "normal") {
      const insufficient = lines.find((l) => l.quantity > l.stock);
      if (insufficient) return toast.error(`สินค้า "${insufficient.name}" มีในสต๊อกเพียง ${num(insufficient.stock)}`);
    }
    setBusy(true);
    const status = saleType === "normal" ? "completed" : "pending";
    const { data: sale, error } = await supabase.from("sales").insert({
      doc_no: docNo, sale_type: saleType, customer_id: customerId,
      customer_name: customerName || null,
      customer_phone: customerPhone || null, channel: channel || null,
      shipping_company: shippingCompany || null, tracking_number: trackingNumber || null,
      shipping_fee: Number(shippingFee) || 0, payment_status: paymentStatus,
      payment_method: paymentMethod || null, payment_note: paymentNote || null,
      subtotal, discount_total: discountTotal, total, status, note: note || null,
      created_by: user?.id ?? null,
    }).select().single();
    if (error) { setBusy(false); return toast.error(error.message); }

    const items = lines.map((l) => ({
      sale_id: sale.id, product_id: l.product_id, quantity: l.quantity,
      price: l.price, cost: l.cost, discount: l.discount,
    }));
    const { error: e2 } = await supabase.from("sales_items").insert(items);
    if (e2) { setBusy(false); return toast.error(e2.message); }

    if (saleType === "normal") {
      // Decrement stock + record movement
      for (const l of lines) {
        const newStock = l.stock - l.quantity;
        await supabase.from("products").update({ stock: newStock }).eq("id", l.product_id);
        await supabase.from("stock_movements").insert({
          product_id: l.product_id, movement_type: "sale", quantity: -l.quantity,
          before_qty: l.stock, after_qty: newStock, ref_id: sale.id,
          note: `ขาย ${docNo}`, created_by: user?.id ?? null,
        });
      }
    }
    setBusy(false);
    toast.success(saleType === "normal" ? "บันทึกการขายแล้ว" : "บันทึกพรีออเดอร์แล้ว");
    nav({ to: "/sales" });
  }

  return (
    <div className="space-y-5">
      <div>
        <h1 className="text-2xl md:text-3xl font-semibold">สร้างรายการขาย</h1>
        <p className="text-sm text-muted-foreground mt-1">เลขเอกสาร: <span className="font-mono">{docNo}</span></p>
      </div>

      <div className="grid lg:grid-cols-3 gap-4">
        <div className="lg:col-span-2 space-y-4">
          <Card className="p-5 space-y-4">
            <h3 className="font-medium">ข้อมูลเอกสาร</h3>
            <div className="grid sm:grid-cols-2 gap-3">
              <div className="space-y-1.5">
                <Label className="text-xs">ประเภทการขาย</Label>
                <Select value={saleType} onValueChange={(v: any) => setSaleType(v)}>
                  <SelectTrigger><SelectValue /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value="normal">ขายปกติ (ตัดสต๊อกทันที)</SelectItem>
                    <SelectItem value="preorder">พรีออเดอร์ (รอสินค้าเข้า)</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-1.5">
                <Label className="text-xs">ช่องทางการขาย</Label>
                <Select value={channel} onValueChange={setChannel}>
                  <SelectTrigger><SelectValue /></SelectTrigger>
                  <SelectContent>
                    {["Walk-in", "Shopee", "Lazada", "TikTok", "Facebook"].map((c) => <SelectItem key={c} value={c}>{c}</SelectItem>)}
                  </SelectContent>
                </Select>
              </div>
              <div className="sm:col-span-2 space-y-1.5">
                <Label className="text-xs">เลือกลูกค้าเดิม</Label>
                <Popover open={customerPickerOpen} onOpenChange={setCustomerPickerOpen}>
                  <PopoverTrigger asChild>
                    <Button variant="outline" role="combobox" className="w-full justify-between font-normal">
                      {customerId ? `${customerName}${customerPhone ? ` · ${customerPhone}` : ""}` : "ค้นหาลูกค้า..."}
                      <Search className="size-4 opacity-50" />
                    </Button>
                  </PopoverTrigger>
                  <PopoverContent className="p-0 w-[--radix-popover-trigger-width]" align="start">
                    <Command>
                      <CommandInput placeholder="พิมพ์ชื่อหรือเบอร์..." />
                      <CommandList>
                        <CommandEmpty>ไม่พบลูกค้า</CommandEmpty>
                        <CommandGroup>
                          <CommandItem onSelect={() => {
                            setCustomerId(null); setCustomerName(""); setCustomerPhone(""); setCustomerAddress("");
                            setCustomerPickerOpen(false);
                          }}>
                            <span className="text-muted-foreground">— ลูกค้าทั่วไป —</span>
                          </CommandItem>
                          {customers.map((c: any) => (
                            <CommandItem key={c.id}
                              value={`${c.first_name} ${c.last_name ?? ""} ${c.phone ?? ""} ${c.customer_code}`}
                              onSelect={() => {
                                setCustomerId(c.id);
                                setCustomerName(`${c.first_name}${c.last_name ? " " + c.last_name : ""}`);
                                setCustomerPhone(c.phone ?? "");
                                setCustomerAddress([c.address, c.province, c.postal_code].filter(Boolean).join(" "));
                                setCustomerPickerOpen(false);
                              }}>
                              <div className="flex flex-col">
                                <span>{c.first_name} {c.last_name}</span>
                                <span className="text-xs text-muted-foreground">{c.phone ?? "—"} · {c.customer_code}</span>
                              </div>
                            </CommandItem>
                          ))}
                        </CommandGroup>
                      </CommandList>
                    </Command>
                  </PopoverContent>
                </Popover>
              </div>
              <div className="space-y-1.5"><Label className="text-xs">ชื่อลูกค้า</Label><Input value={customerName} onChange={(e) => { setCustomerName(e.target.value); setCustomerId(null); }} /></div>
              <div className="space-y-1.5"><Label className="text-xs">เบอร์โทร</Label><Input value={customerPhone} onChange={(e) => { setCustomerPhone(e.target.value); setCustomerId(null); }} /></div>
              <div className="sm:col-span-2 space-y-1.5"><Label className="text-xs">ที่อยู่จัดส่ง</Label><Textarea rows={2} value={customerAddress} onChange={(e) => setCustomerAddress(e.target.value)} /></div>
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
                    <button key={p.id} onClick={() => addLine(p)} className="w-full text-left px-3 py-2 hover:bg-accent text-sm border-b border-border last:border-0 flex justify-between">
                      <span>{p.name} <span className="text-xs text-muted-foreground">({p.sku || p.code || "—"})</span></span>
                      <span className="text-xs text-muted-foreground">คงเหลือ {num(p.stock)}</span>
                    </button>
                  ))}
                </div>
              )}
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead className="text-xs text-muted-foreground">
                  <tr><th className="text-left pb-2">สินค้า</th><th className="text-right pb-2 w-20">จำนวน</th><th className="text-right pb-2 w-28">ราคา</th><th className="text-right pb-2 w-24">ส่วนลด</th><th className="text-right pb-2 w-24">รวม</th><th className="w-8"></th></tr>
                </thead>
                <tbody>
                  {lines.length === 0 && <tr><td colSpan={6} className="text-center py-8 text-muted-foreground text-sm">ยังไม่มีสินค้า</td></tr>}
                  {lines.map((l, i) => (
                    <tr key={i} className="border-t border-border">
                      <td className="py-2">{l.name}<div className="text-[10px] text-muted-foreground">คงเหลือ {num(l.stock)}</div></td>
                      <td><Input type="number" className="text-right h-9" value={l.quantity} onChange={(e) => update(i, { quantity: Number(e.target.value) || 0 })} /></td>
                      <td><Input type="number" className="text-right h-9" value={l.price} onChange={(e) => update(i, { price: Number(e.target.value) || 0 })} /></td>
                      <td><Input type="number" className="text-right h-9" value={l.discount} onChange={(e) => update(i, { discount: Number(e.target.value) || 0 })} /></td>
                      <td className="text-right font-medium">{thb(l.quantity * l.price - l.discount)}</td>
                      <td><Button variant="ghost" size="icon" onClick={() => remove(i)}><Trash2 className="size-4" /></Button></td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </Card>

          <Card className="p-5 space-y-4">
            <h3 className="font-medium">การจัดส่ง</h3>
            <div className="grid sm:grid-cols-3 gap-3">
              <div className="space-y-1.5"><Label className="text-xs">บริษัทขนส่ง</Label><Input value={shippingCompany} onChange={(e) => setShippingCompany(e.target.value)} /></div>
              <div className="space-y-1.5"><Label className="text-xs">Tracking</Label><Input value={trackingNumber} onChange={(e) => setTrackingNumber(e.target.value)} /></div>
              <div className="space-y-1.5"><Label className="text-xs">ค่าส่ง</Label><Input type="number" value={shippingFee} onChange={(e) => setShippingFee(Number(e.target.value) || 0)} /></div>
            </div>
          </Card>
        </div>

        <div className="space-y-4">
          <Card className="p-5 space-y-4">
            <h3 className="font-medium">การชำระเงิน</h3>
            <div className="space-y-1.5">
              <Label className="text-xs">สถานะ</Label>
              <Select value={paymentStatus} onValueChange={(v: any) => setPaymentStatus(v)}>
                <SelectTrigger><SelectValue /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="paid">จ่ายแล้ว</SelectItem>
                  <SelectItem value="unpaid">ยังไม่จ่าย</SelectItem>
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-1.5">
              <Label className="text-xs">วิธีชำระ</Label>
              <Select value={paymentMethod} onValueChange={setPaymentMethod}>
                <SelectTrigger><SelectValue /></SelectTrigger>
                <SelectContent>
                  {["เงินสด", "โอน", "QR Payment"].map((m) => <SelectItem key={m} value={m}>{m}</SelectItem>)}
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-1.5"><Label className="text-xs">รายละเอียด</Label><Textarea value={paymentNote} onChange={(e) => setPaymentNote(e.target.value)} rows={2} /></div>
          </Card>

          <Card className="p-5 space-y-2">
            <h3 className="font-medium">สรุปยอด</h3>
            <Row label="รวมราคาสินค้า" value={thb(subtotal)} />
            <Row label="ส่วนลด" value={`- ${thb(discountTotal)}`} />
            <Row label="ค่าส่ง" value={thb(Number(shippingFee))} />
            <div className="border-t border-border pt-2 mt-2">
              <Row label="ยอดสุทธิ" value={thb(total)} bold />
            </div>
            <Button className="w-full mt-3" onClick={save} disabled={busy}>
              {busy ? "กำลังบันทึก..." : saleType === "normal" ? "บันทึกการขาย" : "จองสินค้า"}
            </Button>
          </Card>
        </div>
      </div>
    </div>
  );
}

function Row({ label, value, bold }: { label: string; value: string; bold?: boolean }) {
  return (
    <div className="flex justify-between text-sm">
      <span className={bold ? "font-medium" : "text-muted-foreground"}>{label}</span>
      <span className={bold ? "font-semibold text-base" : ""}>{value}</span>
    </div>
  );
}
