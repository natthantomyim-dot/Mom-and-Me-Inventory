import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useState, useEffect } from "react";
import { useAuth } from "@/lib/auth";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Card } from "@/components/ui/card";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { toast } from "sonner";
import { motion } from "framer-motion";

export const Route = createFileRoute("/auth")({ component: AuthPage });

function AuthPage() {
  const { signIn, signUp, user, loading } = useAuth();
  const nav = useNavigate();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [fullName, setFullName] = useState("");
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (!loading && user) nav({ to: "/dashboard" });
  }, [user, loading, nav]);

  async function handle(mode: "in" | "up") {
    setBusy(true);
    const { error } = mode === "in"
      ? await signIn(email, password)
      : await signUp(email, password, fullName);
    setBusy(false);
    if (error) toast.error(error);
    else toast.success(mode === "in" ? "เข้าสู่ระบบสำเร็จ" : "สมัครสำเร็จ — ตรวจอีเมลเพื่อยืนยัน");
  }

  return (
    <div className="min-h-screen grid lg:grid-cols-2 bg-background">
      <div className="hidden lg:flex flex-col justify-between p-12 bg-primary text-primary-foreground relative overflow-hidden">
        <div className="relative z-10">
          <div className="flex items-center gap-3">
            <div className="size-11 rounded-2xl bg-primary-foreground text-primary grid place-items-center text-xl font-bold">M</div>
            <div>
              <div className="text-lg font-semibold">Mother And Me</div>
              <div className="text-xs opacity-70">Inventory Management</div>
            </div>
          </div>
        </div>
        <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.1 }} className="relative z-10">
          <h1 className="text-5xl font-semibold tracking-tight leading-tight">
            จัดการสินค้า<br />อย่างมืออาชีพ
          </h1>
          <p className="mt-4 opacity-70 max-w-md">
            ระบบจัดการสต๊อก ขาย ซื้อ และรายงานครบในที่เดียว ใช้งานง่าย รองรับมือถือ
          </p>
        </motion.div>
        <div className="text-xs opacity-50 relative z-10">© Mother And Me</div>
        <div aria-hidden className="absolute -bottom-32 -right-32 size-96 rounded-full bg-white/5" />
        <div aria-hidden className="absolute top-20 -right-10 size-40 rounded-full bg-white/5" />
      </div>

      <div className="flex items-center justify-center p-6">
        <motion.div initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} className="w-full max-w-md">
          <div className="lg:hidden mb-8 text-center">
            <div className="size-12 mx-auto rounded-2xl bg-primary text-primary-foreground grid place-items-center text-xl font-bold">M</div>
            <div className="mt-3 font-semibold text-lg">Mother And Me</div>
          </div>
          <Card className="p-6 shadow-soft">
            <Tabs defaultValue="signin">
              <TabsList className="grid grid-cols-2 w-full mb-4">
                <TabsTrigger value="signin">เข้าสู่ระบบ</TabsTrigger>
                <TabsTrigger value="signup">สมัครใช้งาน</TabsTrigger>
              </TabsList>
              <TabsContent value="signin" className="space-y-4">
                <div className="space-y-2"><Label>อีเมล</Label>
                  <Input type="email" value={email} onChange={(e) => setEmail(e.target.value)} placeholder="you@example.com" /></div>
                <div className="space-y-2"><Label>รหัสผ่าน</Label>
                  <Input type="password" value={password} onChange={(e) => setPassword(e.target.value)} placeholder="••••••••" /></div>
                <Button className="w-full" onClick={() => handle("in")} disabled={busy}>
                  {busy ? "กำลังเข้าสู่ระบบ..." : "เข้าสู่ระบบ"}
                </Button>
              </TabsContent>
              <TabsContent value="signup" className="space-y-4">
                <div className="space-y-2"><Label>ชื่อ-นามสกุล</Label>
                  <Input value={fullName} onChange={(e) => setFullName(e.target.value)} placeholder="ชื่อของคุณ" /></div>
                <div className="space-y-2"><Label>อีเมล</Label>
                  <Input type="email" value={email} onChange={(e) => setEmail(e.target.value)} /></div>
                <div className="space-y-2"><Label>รหัสผ่าน (อย่างน้อย 6 ตัว)</Label>
                  <Input type="password" value={password} onChange={(e) => setPassword(e.target.value)} /></div>
                <Button className="w-full" onClick={() => handle("up")} disabled={busy}>
                  {busy ? "กำลังสมัคร..." : "สมัครใช้งาน"}
                </Button>
                <p className="text-xs text-muted-foreground text-center">
                  ผู้ใช้คนแรกจะได้สิทธิ์ Admin โดยอัตโนมัติ
                </p>
              </TabsContent>
            </Tabs>
          </Card>
        </motion.div>
      </div>
    </div>
  );
}
