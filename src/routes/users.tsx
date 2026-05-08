import { createFileRoute } from "@tanstack/react-router";
import { ProtectedLayout } from "@/components/ProtectedLayout";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { Card } from "@/components/ui/card";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Users as UsersIcon } from "lucide-react";
import { toast } from "sonner";
import { fmtDate } from "@/lib/format";

export const Route = createFileRoute("/users")({ component: () => <ProtectedLayout adminOnly><Users /></ProtectedLayout> });

function Users() {
  const qc = useQueryClient();
  const { data = [] } = useQuery({
    queryKey: ["users-all"],
    queryFn: async () => {
      const [{ data: profiles }, { data: roles }] = await Promise.all([
        supabase.from("profiles").select("*"),
        supabase.from("user_roles").select("*"),
      ]);
      return (profiles ?? []).map((p: any) => ({
        ...p,
        role: roles?.find((r: any) => r.user_id === p.id)?.role ?? "staff",
      }));
    },
  });

  async function changeRole(userId: string, role: "admin" | "staff") {
    await supabase.from("user_roles").delete().eq("user_id", userId);
    const { error } = await supabase.from("user_roles").insert({ user_id: userId, role });
    if (error) return toast.error(error.message);
    toast.success("อัปเดตสิทธิ์แล้ว");
    qc.invalidateQueries({ queryKey: ["users-all"] });
  }

  return (
    <div className="space-y-5">
      <div>
        <h1 className="text-2xl md:text-3xl font-semibold">ผู้ใช้งาน</h1>
        <p className="text-sm text-muted-foreground mt-1">จัดการสิทธิ์ผู้ใช้ในระบบ</p>
      </div>

      <Card className="overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead className="bg-muted/40 text-xs uppercase tracking-wide text-muted-foreground">
              <tr>
                <th className="text-left p-3">ชื่อ</th>
                <th className="text-left p-3">สมัครเมื่อ</th>
                <th className="text-left p-3">สิทธิ์</th>
              </tr>
            </thead>
            <tbody>
              {data.length === 0 && (
                <tr><td colSpan={3} className="text-center py-12 text-muted-foreground">
                  <UsersIcon className="size-10 mx-auto mb-2 opacity-30" />ยังไม่มีผู้ใช้
                </td></tr>
              )}
              {data.map((u: any) => (
                <tr key={u.id} className="border-t border-border">
                  <td className="p-3">{u.full_name || "—"}</td>
                  <td className="p-3 text-xs text-muted-foreground">{fmtDate(u.created_at)}</td>
                  <td className="p-3">
                    <Select value={u.role} onValueChange={(v: any) => changeRole(u.id, v)}>
                      <SelectTrigger className="w-32 h-8"><SelectValue /></SelectTrigger>
                      <SelectContent>
                        <SelectItem value="admin">Admin</SelectItem>
                        <SelectItem value="staff">Staff</SelectItem>
                      </SelectContent>
                    </Select>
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
