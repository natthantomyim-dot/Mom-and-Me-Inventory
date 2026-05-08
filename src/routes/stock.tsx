import { createFileRoute } from "@tanstack/react-router";
import { ProtectedLayout } from "@/components/ProtectedLayout";
import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Search, Boxes } from "lucide-react";
import { useMemo, useState } from "react";
import { thb, num } from "@/lib/format";

export const Route = createFileRoute("/stock")({ component: () => <ProtectedLayout><Stock /></ProtectedLayout> });

function Stock() {
  const { data = [] } = useQuery({
    queryKey: ["products"],
    queryFn: async () => (await supabase.from("products").select("*").order("name")).data ?? [],
  });
  const [q, setQ] = useState("");
  const [filter, setFilter] = useState("all");
  const [sort, setSort] = useState("name");

  const filtered = useMemo(() => {
    let x = [...data];
    if (q) x = x.filter((p: any) => p.name.toLowerCase().includes(q.toLowerCase()));
    if (filter === "low") x = x.filter((p: any) => Number(p.stock) > 0 && Number(p.stock) <= Number(p.min_stock));
    if (filter === "out") x = x.filter((p: any) => Number(p.stock) <= 0);
    if (sort === "stock_desc") x.sort((a: any, b: any) => Number(b.stock) - Number(a.stock));
    if (sort === "stock_asc") x.sort((a: any, b: any) => Number(a.stock) - Number(b.stock));
    return x;
  }, [data, q, filter, sort]);

  const totalValue = filtered.reduce((s: number, p: any) => s + Number(p.stock) * Number(p.cost), 0);
  const totalItems = filtered.reduce((s: number, p: any) => s + Number(p.stock), 0);

  return (
    <div className="space-y-5">
      <div>
        <h1 className="text-2xl md:text-3xl font-semibold">สต๊อกคงเหลือ</h1>
        <p className="text-sm text-muted-foreground mt-1">รายงานสินค้าคงคลังทั้งหมด</p>
      </div>

      <div className="grid sm:grid-cols-3 gap-3">
        <Card className="p-4"><div className="text-xs text-muted-foreground">รายการ</div><div className="text-2xl font-semibold mt-1">{num(filtered.length)}</div></Card>
        <Card className="p-4"><div className="text-xs text-muted-foreground">จำนวนรวม</div><div className="text-2xl font-semibold mt-1">{num(totalItems)}</div></Card>
        <Card className="p-4"><div className="text-xs text-muted-foreground">มูลค่าทุนรวม</div><div className="text-2xl font-semibold mt-1">{thb(totalValue)}</div></Card>
      </div>

      <Card className="p-3 md:p-4">
        <div className="flex flex-wrap gap-2">
          <div className="relative flex-1 min-w-[200px]">
            <Search className="size-4 absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground" />
            <Input className="pl-9" placeholder="ค้นหาสินค้า" value={q} onChange={(e) => setQ(e.target.value)} />
          </div>
          <Select value={filter} onValueChange={setFilter}>
            <SelectTrigger className="w-40"><SelectValue /></SelectTrigger>
            <SelectContent>
              <SelectItem value="all">ทั้งหมด</SelectItem>
              <SelectItem value="low">ใกล้หมด</SelectItem>
              <SelectItem value="out">หมดสต๊อก</SelectItem>
            </SelectContent>
          </Select>
          <Select value={sort} onValueChange={setSort}>
            <SelectTrigger className="w-44"><SelectValue /></SelectTrigger>
            <SelectContent>
              <SelectItem value="name">เรียงชื่อ</SelectItem>
              <SelectItem value="stock_desc">มาก → น้อย</SelectItem>
              <SelectItem value="stock_asc">น้อย → มาก</SelectItem>
            </SelectContent>
          </Select>
        </div>
      </Card>

      <Card className="overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead className="bg-muted/40 text-xs uppercase tracking-wide text-muted-foreground">
              <tr>
                <th className="text-left p-3">สินค้า</th>
                <th className="text-left p-3">SKU</th>
                <th className="text-left p-3">หมวดหมู่</th>
                <th className="text-right p-3">คงเหลือ</th>
                <th className="text-right p-3">ทุน/หน่วย</th>
                <th className="text-right p-3">มูลค่า</th>
                <th className="text-left p-3">สถานะ</th>
              </tr>
            </thead>
            <tbody>
              {filtered.length === 0 && (
                <tr><td colSpan={7} className="text-center py-12 text-muted-foreground">
                  <Boxes className="size-10 mx-auto mb-2 opacity-30" />ไม่มีข้อมูล
                </td></tr>
              )}
              {filtered.map((p: any) => {
                const status = Number(p.stock) <= 0 ? "out" : Number(p.stock) <= Number(p.min_stock) ? "low" : "ok";
                return (
                  <tr key={p.id} className="border-t border-border hover:bg-muted/30">
                    <td className="p-3">{p.name}</td>
                    <td className="p-3 text-xs text-muted-foreground">{p.sku || p.code || "—"}</td>
                    <td className="p-3 text-xs">{p.category || "—"}</td>
                    <td className="p-3 text-right">{num(Number(p.stock))} {p.unit}</td>
                    <td className="p-3 text-right">{thb(Number(p.cost))}</td>
                    <td className="p-3 text-right font-medium">{thb(Number(p.stock) * Number(p.cost))}</td>
                    <td className="p-3">
                      <span className={`text-xs px-2 py-0.5 rounded-full ${
                        status === "out" ? "bg-destructive/15 text-destructive" :
                        status === "low" ? "bg-warning/20" : "bg-success/15"
                      }`}>{status === "out" ? "หมด" : status === "low" ? "ใกล้หมด" : "ปกติ"}</span>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </Card>
    </div>
  );
}
