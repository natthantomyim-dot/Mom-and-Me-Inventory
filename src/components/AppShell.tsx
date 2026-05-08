import { Link, useRouterState } from "@tanstack/react-router";
import {
  LayoutDashboard, Package, ShoppingCart, Truck, BarChart3,
  Boxes, History, Users, UserSquare2, Moon, Sun, LogOut, Menu, X
} from "lucide-react";
import { useState } from "react";
import { useAuth } from "@/lib/auth";
import { useTheme } from "@/lib/theme";
import { Button } from "@/components/ui/button";
import { motion, AnimatePresence } from "framer-motion";

const nav = [
  { to: "/dashboard", label: "ภาพรวม", icon: LayoutDashboard },
  { to: "/products", label: "สินค้า", icon: Package },
  { to: "/customers", label: "ลูกค้า", icon: UserSquare2 },
  { to: "/sales", label: "ขายสินค้า", icon: ShoppingCart },
  { to: "/purchases", label: "ซื้อเข้า", icon: Truck },
  { to: "/stock", label: "สต๊อกคงเหลือ", icon: Boxes },
  { to: "/movements", label: "ประวัติสต๊อก", icon: History },
  { to: "/reports", label: "รายงาน", icon: BarChart3 },
];

export function AppShell({ children }: { children: React.ReactNode }) {
  const { signOut, user, role, isAdmin } = useAuth();
  const { theme, toggle } = useTheme();
  const path = useRouterState({ select: (s) => s.location.pathname });
  const [mobileOpen, setMobileOpen] = useState(false);

  const items = isAdmin ? [...nav, { to: "/users", label: "ผู้ใช้งาน", icon: Users }] : nav;

  return (
    <div className="min-h-screen bg-background">
      {/* Desktop sidebar */}
      <aside className="hidden md:fixed md:inset-y-0 md:left-0 md:z-30 md:flex md:w-64 md:flex-col bg-sidebar border-r border-sidebar-border">
        <div className="px-6 py-6 border-b border-sidebar-border">
          <Link to="/dashboard" className="flex items-center gap-2">
            <div className="size-9 rounded-xl bg-primary text-primary-foreground grid place-items-center font-bold">M</div>
            <div>
              <div className="text-base font-semibold tracking-tight">Mother And Me</div>
              <div className="text-[11px] text-muted-foreground">Inventory System</div>
            </div>
          </Link>
        </div>
        <nav className="flex-1 px-3 py-4 space-y-1 overflow-y-auto">
          {items.map((it) => {
            const active = path === it.to || path.startsWith(it.to + "/");
            return (
              <Link key={it.to} to={it.to}
                className={`flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm transition-all ${
                  active ? "bg-sidebar-accent text-sidebar-accent-foreground font-medium" : "text-sidebar-foreground/70 hover:bg-sidebar-accent/60 hover:text-sidebar-accent-foreground"
                }`}>
                <it.icon className="size-4" />
                {it.label}
              </Link>
            );
          })}
        </nav>
        <div className="p-3 border-t border-sidebar-border space-y-2">
          <div className="px-3 py-2 rounded-lg bg-accent/40">
            <div className="text-xs text-muted-foreground">เข้าสู่ระบบเป็น</div>
            <div className="text-sm font-medium truncate">{user?.email}</div>
            <div className="text-[10px] uppercase tracking-wide text-muted-foreground mt-0.5">{role}</div>
          </div>
          <div className="flex gap-2">
            <Button variant="outline" size="sm" onClick={toggle} className="flex-1">
              {theme === "dark" ? <Sun className="size-4" /> : <Moon className="size-4" />}
            </Button>
            <Button variant="outline" size="sm" onClick={signOut} className="flex-1">
              <LogOut className="size-4" />
            </Button>
          </div>
        </div>
      </aside>

      {/* Mobile top bar */}
      <header className="md:hidden sticky top-0 z-40 bg-background/80 backdrop-blur border-b border-border px-4 h-14 flex items-center justify-between">
        <Link to="/dashboard" className="flex items-center gap-2">
          <div className="size-8 rounded-lg bg-primary text-primary-foreground grid place-items-center font-bold text-sm">M</div>
          <span className="font-semibold">Mother And Me</span>
        </Link>
        <div className="flex items-center gap-1">
          <Button variant="ghost" size="icon" onClick={toggle}>
            {theme === "dark" ? <Sun className="size-4" /> : <Moon className="size-4" />}
          </Button>
          <Button variant="ghost" size="icon" onClick={() => setMobileOpen(true)}>
            <Menu className="size-5" />
          </Button>
        </div>
      </header>

      <AnimatePresence>
        {mobileOpen && (
          <>
            <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}
              onClick={() => setMobileOpen(false)} className="fixed inset-0 z-50 bg-black/40 md:hidden" />
            <motion.aside initial={{ x: "100%" }} animate={{ x: 0 }} exit={{ x: "100%" }}
              transition={{ type: "spring", damping: 25, stiffness: 250 }}
              className="fixed inset-y-0 right-0 z-50 w-72 bg-sidebar border-l border-sidebar-border md:hidden flex flex-col">
              <div className="flex items-center justify-between p-4 border-b border-sidebar-border">
                <span className="font-semibold">เมนู</span>
                <Button variant="ghost" size="icon" onClick={() => setMobileOpen(false)}><X className="size-5" /></Button>
              </div>
              <nav className="flex-1 p-3 space-y-1 overflow-y-auto">
                {items.map((it) => {
                  const active = path === it.to || path.startsWith(it.to + "/");
                  return (
                    <Link key={it.to} to={it.to} onClick={() => setMobileOpen(false)}
                      className={`flex items-center gap-3 px-3 py-3 rounded-lg text-sm ${
                        active ? "bg-sidebar-accent font-medium" : "hover:bg-sidebar-accent/60"
                      }`}>
                      <it.icon className="size-4" /> {it.label}
                    </Link>
                  );
                })}
              </nav>
              <div className="p-3 border-t border-sidebar-border space-y-2">
                <div className="text-xs text-muted-foreground px-1">{user?.email} · {role}</div>
                <Button variant="outline" className="w-full" onClick={signOut}>
                  <LogOut className="size-4 mr-2" /> ออกจากระบบ
                </Button>
              </div>
            </motion.aside>
          </>
        )}
      </AnimatePresence>

      <main className="md:pl-64 min-h-screen">
        <div className="p-4 md:p-8 max-w-[1400px] mx-auto">
          <motion.div initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.25 }}>
            {children}
          </motion.div>
        </div>
      </main>
    </div>
  );
}
