import { createFileRoute, Link } from "@tanstack/react-router";
import { ProtectedLayout } from "@/components/ProtectedLayout";
import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Plus, Truck } from "lucide-react";
import { thb, fmtDate } from "@/lib/format";

export const Route = createFileRoute("/purchases/")({ component: () => <ProtectedLayout><Purchases /></ProtectedLayout> });

function Purchases() {
  const { data = [] } = useQuery({
    queryKey: ["purchases"],
    queryFn: async () => (await supabase.from("purchases").select("*").order("purchase_date", { ascending: false }).limit(100)).data ?? [],
  });

  return (
    <div className="space-y-5">
      <div className="flex items-center justify-between flex-wrap gap-3">
        <div>
          <h1 className="text-2xl md:text-3xl font-semibold">ซื้อเข้าสต๊อก</h1>
          <p className="text-sm text-muted-foreground mt-1">รับสินค้าเข้าคลัง</p>
        </div>
        <Link to="/purchases/new"><Button><Plus className="size-4 mr-2" />รับสินค้าเข้า</Button></Link>
      </div>

      <Card className="overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead className="bg-muted/40 text-xs uppercase tracking-wide text-muted-foreground">
              <tr>
                <th className="text-left p-3">เลขเอกสาร</th>
                <th className="text-left p-3">วันที่</th>
                <th className="text-left p-3">Invoice</th>
                <th className="text-right p-3">ยอดรวม</th>
              </tr>
            </thead>
            <tbody>
              {data.length === 0 && (
                <tr><td colSpan={4} className="text-center py-12 text-muted-foreground">
                  <Truck className="size-10 mx-auto mb-2 opacity-30" />ยังไม่มีรายการซื้อเข้า
                </td></tr>
              )}
              {data.map((p: any) => (
                <tr key={p.id} className="border-t border-border hover:bg-muted/30">
                  <td className="p-3 font-mono text-xs">{p.doc_no}</td>
                  <td className="p-3">{fmtDate(p.purchase_date)}</td>
                  <td className="p-3">{p.invoice_no || "—"}</td>
                  <td className="p-3 text-right font-medium">{thb(Number(p.total))}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Card>
    </div>
  );
}
