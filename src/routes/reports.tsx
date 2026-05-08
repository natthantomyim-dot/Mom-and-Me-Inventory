import { createFileRoute } from "@tanstack/react-router";
import { ProtectedLayout } from "@/components/ProtectedLayout";
import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { thb, num } from "@/lib/format";
import { ResponsiveContainer, BarChart, Bar, XAxis, YAxis, Tooltip, CartesianGrid } from "recharts";
import { useMemo, useState } from "react";
import { ChevronLeft, ChevronRight } from "lucide-react";

export const Route = createFileRoute("/reports")({ component: () => <ProtectedLayout><Reports /></ProtectedLayout> });

const TH_MONTHS = ["มกราคม","กุมภาพันธ์","มีนาคม","เมษายน","พฤษภาคม","มิถุนายน","กรกฎาคม","สิงหาคม","กันยายน","ตุลาคม","พฤศจิกายน","ธันวาคม"];

function Reports() {
  const today = new Date();
  const [year, setYear] = useState(today.getFullYear());
  const [month, setMonth] = useState(today.getMonth()); // 0-11

  const monthStart = useMemo(() => new Date(year, month, 1, 0, 0, 0, 0), [year, month]);
  const monthEnd = useMemo(() => new Date(year, month + 1, 1, 0, 0, 0, 0), [year, month]);
  const daysInMonth = useMemo(() => new Date(year, month + 1, 0).getDate(), [year, month]);

  const { data } = useQuery({
    queryKey: ["reports", year, month],
    queryFn: async () => {
      const [salesItems, purchases] = await Promise.all([
        supabase.from("sales_items").select("quantity,price,cost,product_id,sales!inner(sale_date,status)")
          .gte("sales.sale_date", monthStart.toISOString())
          .lt("sales.sale_date", monthEnd.toISOString()),
        supabase.from("purchases").select("total,purchase_date")
          .gte("purchase_date", monthStart.toISOString())
          .lt("purchase_date", monthEnd.toISOString()),
      ]);
      const prods = (await supabase.from("products").select("id,name")).data ?? [];
      return { items: salesItems.data ?? [], purchases: purchases.data ?? [], prods };
    },
  });

  const summary = useMemo(() => {
    const items = data?.items ?? [];
    const revenue = items.reduce((s: number, i: any) => s + Number(i.quantity) * Number(i.price), 0);
    const cost = items.reduce((s: number, i: any) => s + Number(i.quantity) * Number(i.cost), 0);
    const qty = items.reduce((s: number, i: any) => s + Number(i.quantity), 0);
    const profit = revenue - cost;
    const purchaseTotal = (data?.purchases ?? []).reduce((s: number, p: any) => s + Number(p.total), 0);
    return { revenue, cost, profit, qty, purchaseTotal };
  }, [data]);

  const daily = useMemo(() => {
    const days: { day: string; dayNum: number; revenue: number; profit: number; qty: number }[] = [];
    for (let i = 1; i <= daysInMonth; i++) {
      days.push({ day: String(i), dayNum: i, revenue: 0, profit: 0, qty: 0 });
    }
    (data?.items ?? []).forEach((it: any) => {
      const d = new Date(it.sales.sale_date);
      const idx = d.getDate() - 1;
      if (idx >= 0 && idx < days.length) {
        days[idx].revenue += Number(it.quantity) * Number(it.price);
        days[idx].profit += Number(it.quantity) * (Number(it.price) - Number(it.cost));
        days[idx].qty += Number(it.quantity);
      }
    });
    return days;
  }, [data, daysInMonth]);

  const top = useMemo(() => {
    const tally: Record<string, { qty: number; revenue: number }> = {};
    (data?.items ?? []).forEach((it: any) => {
      if (!tally[it.product_id]) tally[it.product_id] = { qty: 0, revenue: 0 };
      tally[it.product_id].qty += Number(it.quantity);
      tally[it.product_id].revenue += Number(it.quantity) * Number(it.price);
    });
    return Object.entries(tally)
      .map(([pid, v]) => ({ name: data?.prods.find((p: any) => p.id === pid)?.name ?? "—", ...v }))
      .sort((a, b) => b.revenue - a.revenue).slice(0, 10);
  }, [data]);

  const years = useMemo(() => {
    const arr: number[] = [];
    for (let y = today.getFullYear() - 4; y <= today.getFullYear() + 1; y++) arr.push(y);
    return arr;
  }, [today]);

  function shift(delta: number) {
    const d = new Date(year, month + delta, 1);
    setYear(d.getFullYear());
    setMonth(d.getMonth());
  }

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-2xl md:text-3xl font-semibold">รายงาน</h1>
          <p className="text-sm text-muted-foreground mt-1">
            สรุปยอดขายประจำเดือน {TH_MONTHS[month]} {year + 543}
          </p>
        </div>
        <div className="flex items-center gap-2">
          <Button variant="outline" size="icon" onClick={() => shift(-1)}><ChevronLeft className="size-4" /></Button>
          <Select value={String(month)} onValueChange={(v) => setMonth(Number(v))}>
            <SelectTrigger className="w-36"><SelectValue /></SelectTrigger>
            <SelectContent>
              {TH_MONTHS.map((m, i) => <SelectItem key={i} value={String(i)}>{m}</SelectItem>)}
            </SelectContent>
          </Select>
          <Select value={String(year)} onValueChange={(v) => setYear(Number(v))}>
            <SelectTrigger className="w-28"><SelectValue /></SelectTrigger>
            <SelectContent>
              {years.map((y) => <SelectItem key={y} value={String(y)}>{y + 543}</SelectItem>)}
            </SelectContent>
          </Select>
          <Button variant="outline" size="icon" onClick={() => shift(1)}><ChevronRight className="size-4" /></Button>
        </div>
      </div>

      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        <Card className="p-4"><div className="text-xs text-muted-foreground">ยอดขาย</div><div className="text-xl font-semibold mt-1">{thb(summary.revenue)}</div></Card>
        <Card className="p-4"><div className="text-xs text-muted-foreground">ทุนรวม</div><div className="text-xl font-semibold mt-1">{thb(summary.cost)}</div></Card>
        <Card className="p-4"><div className="text-xs text-muted-foreground">กำไร</div><div className="text-xl font-semibold mt-1 text-success">{thb(summary.profit)}</div></Card>
        <Card className="p-4"><div className="text-xs text-muted-foreground">ยอดซื้อเข้า</div><div className="text-xl font-semibold mt-1">{thb(summary.purchaseTotal)}</div></Card>
      </div>

      <Card className="p-5">
        <h3 className="font-medium mb-4">ยอดขาย & กำไรรายวัน — {TH_MONTHS[month]} {year + 543}</h3>
        <div className="h-72">
          <ResponsiveContainer>
            <BarChart data={daily}>
              <CartesianGrid stroke="var(--color-border)" strokeDasharray="3 3" vertical={false} />
              <XAxis dataKey="day" tick={{ fontSize: 10, fill: "var(--color-muted-foreground)" }} axisLine={false} tickLine={false} />
              <YAxis tick={{ fontSize: 10, fill: "var(--color-muted-foreground)" }} axisLine={false} tickLine={false} />
              <Tooltip contentStyle={{ background: "var(--color-card)", border: "1px solid var(--color-border)", borderRadius: 8 }}
                labelFormatter={(l) => `วันที่ ${l} ${TH_MONTHS[month]}`}
                formatter={(v: any, n: any) => [thb(Number(v)), n === "revenue" ? "ยอดขาย" : "กำไร"]} />
              <Bar dataKey="revenue" fill="var(--color-foreground)" radius={[4,4,0,0]} />
              <Bar dataKey="profit" fill="var(--color-muted-foreground)" radius={[4,4,0,0]} />
            </BarChart>
          </ResponsiveContainer>
        </div>
      </Card>

      <Card className="p-5">
        <h3 className="font-medium mb-4">ยอดขายแยกตามวัน</h3>
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead className="text-xs text-muted-foreground border-b border-border">
              <tr>
                <th className="text-left py-2">วันที่</th>
                <th className="text-right py-2">จำนวนชิ้น</th>
                <th className="text-right py-2">ยอดขาย</th>
                <th className="text-right py-2">กำไร</th>
              </tr>
            </thead>
            <tbody>
              {daily.map((d) => (
                <tr key={d.dayNum} className={`border-b border-border last:border-0 ${d.revenue === 0 ? "text-muted-foreground" : ""}`}>
                  <td className="py-2">{d.dayNum} {TH_MONTHS[month]}</td>
                  <td className="text-right">{num(d.qty)}</td>
                  <td className="text-right font-medium">{thb(d.revenue)}</td>
                  <td className="text-right">{thb(d.profit)}</td>
                </tr>
              ))}
              <tr className="font-semibold border-t-2 border-border">
                <td className="py-2">รวมทั้งเดือน</td>
                <td className="text-right">{num(summary.qty)}</td>
                <td className="text-right">{thb(summary.revenue)}</td>
                <td className="text-right text-success">{thb(summary.profit)}</td>
              </tr>
            </tbody>
          </table>
        </div>
      </Card>

      <Card className="p-5">
        <h3 className="font-medium mb-4">สินค้าขายดี Top 10</h3>
        <div className="space-y-2">
          {top.length === 0 && <div className="text-sm text-muted-foreground">ยังไม่มีข้อมูลในเดือนนี้</div>}
          {top.map((t, i) => (
            <div key={t.name + i} className="flex items-center justify-between border-b border-border last:border-0 py-2">
              <div className="flex items-center gap-3 min-w-0">
                <div className="size-7 rounded-md bg-accent grid place-items-center text-xs font-medium">{i + 1}</div>
                <span className="truncate text-sm">{t.name}</span>
              </div>
              <div className="text-xs text-muted-foreground">{num(t.qty)} ชิ้น · {thb(t.revenue)}</div>
            </div>
          ))}
        </div>
      </Card>
    </div>
  );
}
