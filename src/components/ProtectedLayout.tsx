import { useAuth } from "@/lib/auth";
import { AppShell } from "./AppShell";
import { Loader2 } from "lucide-react";
import { useNavigate } from "@tanstack/react-router";
import { useEffect } from "react";

export function ProtectedLayout({ children, adminOnly = false }: { children: React.ReactNode; adminOnly?: boolean }) {
  const { user, loading, isAdmin } = useAuth();
  const navigate = useNavigate();

  useEffect(() => {
    if (!loading && !user) navigate({ to: "/auth" });
  }, [loading, user, navigate]);

  if (loading) {
    return <div className="min-h-screen grid place-items-center"><Loader2 className="size-6 animate-spin text-muted-foreground" /></div>;
  }
  if (!user) return null;
  if (adminOnly && !isAdmin) {
    return <AppShell><div className="text-center py-20 text-muted-foreground">เฉพาะผู้ดูแลระบบเท่านั้น</div></AppShell>;
  }
  return <AppShell>{children}</AppShell>;
}
