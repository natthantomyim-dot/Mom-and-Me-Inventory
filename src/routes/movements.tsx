import { createFileRoute } from "@tanstack/react-router";
import { ProtectedLayout } from "@/components/ProtectedLayout";
import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { Card } from "@/components/ui/card";
import { History } from "lucide-react";
import { num, fmtDateTime } from "@/lib/format";

export const Route = createFileRoute("/movements")({ component: () => <ProtectedLayout><Movements /></ProtectedLayout> });

function Movements() {
  const { data = [] } = useQuery({
    queryKey: ["movements"],
    queryFn: async () => {
      const { data } = await supabase
        .from("stock_movements")
        .select("*, products(name)")
        .order("created_at", { ascending: false })
        .limit(200);
      return data ?? [];
    },
  });

  const labels: Record<string, string> = { purchase: "ซื้อเข้า", sale: "ขายออก", return: "คืนสินค้า", adjust: "ปรับสต๊อก" };

  return (
    <div className="space-y-5">
      <div>
        <h1 className="text-2xl md:text-3xl font-semibold">ประวัติสต๊อก</h1>
        <p className="text-sm text-muted-foreground mt-1">การเคลื่อนไหวของสินค้าทั้งหมด</p>
      </div>

      <Card className="overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead className="bg-muted/40 text-xs uppercase tracking-wide text-muted-foreground">
              <tr>
                <th className="text-left p-3">วันเวลา</th>
                <th className="text-left p-3">สินค้า</th>
                <th className="text-left p-3">ประเภท</th>
                <th className="text-right p-3">จำนวน</th>
                <th className="text-right p-3">ก่อน</th>
                <th className="text-right p-3">หลัง</th>
                <th className="text-left p-3">หมายเหตุ</th>
              </tr>
            </thead>
            <tbody>
              {data.length === 0 && (
                <tr><td colSpan={7} className="text-center py-12 text-muted-foreground">
                  <History className="size-10 mx-auto mb-2 opacity-30" />ยังไม่มีประวัติ
                </td></tr>
              )}
              {data.map((m: any) => (
                <tr key={m.id} className="border-t border-border hover:bg-muted/30">
                  <td className="p-3 text-xs">{fmtDateTime(m.created_at)}</td>
                  <td className="p-3">{m.products?.name ?? "—"}</td>
                  <td className="p-3"><span className="text-xs px-2 py-0.5 rounded-full bg-accent">{labels[m.movement_type]}</span></td>
                  <td className={`p-3 text-right font-medium ${Number(m.quantity) >= 0 ? "text-success" : "text-destructive"}`}>
                    {Number(m.quantity) >= 0 ? "+" : ""}{num(Number(m.quantity))}
                  </td>
                  <td className="p-3 text-right text-muted-foreground">{num(Number(m.before_qty))}</td>
                  <td className="p-3 text-right">{num(Number(m.after_qty))}</td>
                  <td className="p-3 text-xs text-muted-foreground">{m.note || "—"}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Card>
    </div>
  );
}
