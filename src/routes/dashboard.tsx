import { createFileRoute } from "@tanstack/react-router";
import { ProtectedLayout } from "@/components/ProtectedLayout";
import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { Card } from "@/components/ui/card";
import { Package, AlertTriangle, TrendingUp, Wallet } from "lucide-react";
import { thb, num } from "@/lib/format";
import { ResponsiveContainer, LineChart, Line, XAxis, YAxis, Tooltip, CartesianGrid, BarChart, Bar } from "recharts";
import { motion } from "framer-motion";

export const Route = createFileRoute("/dashboard")({ component: () => <ProtectedLayout><Dashboard /></ProtectedLayout> });

function Dashboard() {
  const { data } = useQuery({
    queryKey: ["dashboard"],
    queryFn: async () => {
      const today = new Date(); today.setHours(0, 0, 0, 0);
      const monthStart = new Date(today.getFullYear(), today.getMonth(), 1);
      const last7 = new Date(); last7.setDate(last7.getDate() - 6); last7.setHours(0,0,0,0);

      const [products, salesToday, salesMonth, salesItems7d] = await Promise.all([
        supabase.from("products").select("id,name,stock,min_stock,price,cost"),
        supabase.from("sales").select("total,sale_date").gte("sale_date", today.toISOString()).eq("status", "completed"),
        supabase.from("sales").select("total,sale_date").gte("sale_date", monthStart.toISOString()).eq("status", "completed"),
        supabase.from("sales_items").select("quantity,price,cost,sale_id,product_id,sales!inner(sale_date,status)").gte("sales.sale_date", last7.toISOString()),
      ]);

      const prods = products.data ?? [];
      const totalProducts = prods.length;
      const totalValue = prods.reduce((s, p) => s + Number(p.stock) * Number(p.cost), 0);
      const lowStock = prods.filter((p) => Number(p.stock) > 0 && Number(p.stock) <= Number(p.min_stock)).length;
      const outStock = prods.filter((p) => Number(p.stock) <= 0).length;
      const todayTotal = (salesToday.data ?? []).reduce((s, x) => s + Number(x.total), 0);
      const monthTotal = (salesMonth.data ?? []).reduce((s, x) => s + Number(x.total), 0);

      // 7-day chart
      const days: { day: string; total: number }[] = [];
      for (let i = 6; i >= 0; i--) {
        const d = new Date(); d.setDate(d.getDate() - i); d.setHours(0,0,0,0);
        days.push({ day: d.toLocaleDateString("th-TH", { weekday: "short", day: "numeric" }), total: 0 });
      }
      (salesItems7d.data ?? []).forEach((it: any) => {
        const d = new Date(it.sales.sale_date); d.setHours(0,0,0,0);
        const idx = days.findIndex((x, i) => {
          const dd = new Date(); dd.setDate(dd.getDate() - (6 - i)); dd.setHours(0,0,0,0);
          return dd.getTime() === d.getTime();
        });
        if (idx >= 0) days[idx].total += Number(it.quantity) * Number(it.price);
      });

      // top products
      const tally: Record<string, { qty: number; revenue: number }> = {};
      (salesItems7d.data ?? []).forEach((it: any) => {
        if (!tally[it.product_id]) tally[it.product_id] = { qty: 0, revenue: 0 };
        tally[it.product_id].qty += Number(it.quantity);
        tally[it.product_id].revenue += Number(it.quantity) * Number(it.price);
      });
      const top = Object.entries(tally)
        .map(([pid, v]) => ({ name: prods.find((p) => p.id === pid)?.name ?? "—", ...v }))
        .sort((a, b) => b.qty - a.qty).slice(0, 5);

      const lowList = prods.filter((p) => Number(p.stock) <= Number(p.min_stock)).slice(0, 6);

      return { totalProducts, totalValue, lowStock, outStock, todayTotal, monthTotal, days, top, lowList };
    },
  });

  const cards = [
    { label: "สินค้าทั้งหมด", value: num(data?.totalProducts ?? 0), icon: Package, hint: `${data?.lowStock ?? 0} ใกล้หมด · ${data?.outStock ?? 0} หมด` },
    { label: "มูลค่าสต๊อก", value: thb(data?.totalValue ?? 0), icon: Wallet, hint: "ราคาทุนรวม" },
    { label: "ยอดขายวันนี้", value: thb(data?.todayTotal ?? 0), icon: TrendingUp, hint: "เฉพาะที่บันทึกแล้ว" },
    { label: "ยอดขายเดือนนี้", value: thb(data?.monthTotal ?? 0), icon: TrendingUp, hint: new Date().toLocaleDateString("th-TH", { month: "long", year: "numeric" }) },
  ];

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl md:text-3xl font-semibold tracking-tight">ภาพรวมระบบ</h1>
        <p className="text-sm text-muted-foreground mt-1">สรุปข้อมูลธุรกิจของคุณแบบเรียลไทม์</p>
      </div>

      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 md:gap-4">
        {cards.map((c, i) => (
          <motion.div key={c.label} initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: i * 0.05 }}>
            <Card className="p-4 md:p-5 hover:shadow-elevated transition-shadow">
              <div className="flex items-start justify-between">
                <div>
                  <div className="text-xs text-muted-foreground">{c.label}</div>
                  <div className="text-xl md:text-2xl font-semibold mt-2">{c.value}</div>
                </div>
                <div className="size-9 rounded-xl bg-accent grid place-items-center"><c.icon className="size-4" /></div>
              </div>
              <div className="text-[11px] text-muted-foreground mt-3">{c.hint}</div>
            </Card>
          </motion.div>
        ))}
      </div>

      <div className="grid lg:grid-cols-3 gap-4">
        <Card className="p-5 lg:col-span-2">
          <div className="flex items-center justify-between mb-4">
            <h3 className="font-medium">ยอดขายย้อนหลัง 7 วัน</h3>
          </div>
          <div className="h-64">
            <ResponsiveContainer>
              <LineChart data={data?.days ?? []}>
                <CartesianGrid stroke="var(--color-border)" strokeDasharray="3 3" vertical={false} />
                <XAxis dataKey="day" tick={{ fontSize: 11, fill: "var(--color-muted-foreground)" }} axisLine={false} tickLine={false} />
                <YAxis tick={{ fontSize: 11, fill: "var(--color-muted-foreground)" }} axisLine={false} tickLine={false} />
                <Tooltip contentStyle={{ background: "var(--color-card)", border: "1px solid var(--color-border)", borderRadius: 8 }} />
                <Line type="monotone" dataKey="total" stroke="var(--color-foreground)" strokeWidth={2} dot={{ r: 3 }} />
              </LineChart>
            </ResponsiveContainer>
          </div>
        </Card>

        <Card className="p-5">
          <h3 className="font-medium mb-4">สินค้าขายดี (7 วัน)</h3>
          <div className="space-y-3">
            {(data?.top ?? []).length === 0 && <div className="text-sm text-muted-foreground">ยังไม่มีข้อมูลขาย</div>}
            {data?.top.map((t, i) => (
              <div key={t.name + i} className="flex items-center justify-between text-sm">
                <div className="flex items-center gap-3 min-w-0">
                  <div className="size-7 rounded-md bg-accent grid place-items-center text-xs font-medium">{i + 1}</div>
                  <span className="truncate">{t.name}</span>
                </div>
                <div className="text-muted-foreground text-xs">{num(t.qty)} ชิ้น</div>
              </div>
            ))}
          </div>
        </Card>
      </div>

      <Card className="p-5">
        <div className="flex items-center gap-2 mb-4">
          <AlertTriangle className="size-4 text-warning" />
          <h3 className="font-medium">แจ้งเตือนสินค้าใกล้หมด / หมด</h3>
        </div>
        {(data?.lowList ?? []).length === 0 ? (
          <div className="text-sm text-muted-foreground">ทุกอย่างเรียบร้อย</div>
        ) : (
          <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-2">
            {data?.lowList.map((p) => (
              <div key={p.id} className="flex items-center justify-between border border-border rounded-lg px-3 py-2">
                <div className="text-sm truncate">{p.name}</div>
                <div className={`text-xs px-2 py-0.5 rounded-full ${Number(p.stock) <= 0 ? "bg-destructive/10 text-destructive" : "bg-warning/15 text-warning"}`}>
                  {num(Number(p.stock))} {Number(p.stock) <= 0 ? "หมด" : "ใกล้หมด"}
                </div>
              </div>
            ))}
          </div>
        )}
      </Card>
    </div>
  );
}
