import { createFileRoute, Link } from "@tanstack/react-router";
import { ProtectedLayout } from "@/components/ProtectedLayout";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Plus, ShoppingCart, Trash2, Search } from "lucide-react";
import { useState, useMemo } from "react";
import { thb, num, fmtDate, genDocNo } from "@/lib/format";
import { toast } from "sonner";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { useAuth } from "@/lib/auth";
import { motion } from "framer-motion";

export const Route = createFileRoute("/sales/")({ component: () => <ProtectedLayout><Sales /></ProtectedLayout> });

function Sales() {
  const { data: sales = [] } = useQuery({
    queryKey: ["sales"],
    queryFn: async () => {
      const { data } = await supabase.from("sales").select("*").order("sale_date", { ascending: false }).limit(100);
      return data ?? [];
    },
  });

  return (
    <div className="space-y-5">
      <div className="flex items-center justify-between flex-wrap gap-3">
        <div>
          <h1 className="text-2xl md:text-3xl font-semibold">ขายสินค้า</h1>
          <p className="text-sm text-muted-foreground mt-1">บันทึกรายการขายและจัดการพรีออเดอร์</p>
        </div>
        <Link to="/sales/new"><Button><Plus className="size-4 mr-2" />สร้างรายการขาย</Button></Link>
      </div>

      <Card className="overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead className="bg-muted/40 text-xs uppercase tracking-wide text-muted-foreground">
              <tr>
                <th className="text-left p-3">เลขเอกสาร</th>
                <th className="text-left p-3">วันที่</th>
                <th className="text-left p-3">ลูกค้า</th>
                <th className="text-left p-3">ช่องทาง</th>
                <th className="text-left p-3">ประเภท</th>
                <th className="text-right p-3">ยอดรวม</th>
                <th className="text-left p-3">สถานะ</th>
              </tr>
            </thead>
            <tbody>
              {sales.length === 0 && (
                <tr><td colSpan={7} className="text-center py-12 text-muted-foreground">
                  <ShoppingCart className="size-10 mx-auto mb-2 opacity-30" />ยังไม่มีรายการขาย
                </td></tr>
              )}
              {sales.map((s: any) => (
                <tr key={s.id} className="border-t border-border hover:bg-muted/30">
                  <td className="p-3 font-mono text-xs">{s.doc_no}</td>
                  <td className="p-3">{fmtDate(s.sale_date)}</td>
                  <td className="p-3">{s.customer_name || "—"}</td>
                  <td className="p-3">{s.channel || "—"}</td>
                  <td className="p-3">
                    <span className={`text-xs px-2 py-0.5 rounded-full ${s.sale_type === "preorder" ? "bg-warning/15" : "bg-accent"}`}>
                      {s.sale_type === "preorder" ? "พรีออเดอร์" : "ขายปกติ"}
                    </span>
                  </td>
                  <td className="p-3 text-right font-medium">{thb(Number(s.total))}</td>
                  <td className="p-3">
                    <span className={`text-xs px-2 py-0.5 rounded-full ${s.status === "completed" ? "bg-success/15" : "bg-muted"}`}>
                      {s.status === "completed" ? "เสร็จสิ้น" : "รอสินค้า"}
                    </span>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Card>
    </div>
  );
}
