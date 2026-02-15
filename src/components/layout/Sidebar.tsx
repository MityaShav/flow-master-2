import { useState } from "react";
import { NavLink, useLocation } from "react-router-dom";
import { motion, AnimatePresence } from "framer-motion";
import {
  Bot,
  LayoutDashboard,
  Users,
  Image,
  BarChart3,
  Send,
  Settings,
  Sparkles,
} from "lucide-react";
import { cn } from "@/lib/utils";

const navItems = [
  { icon: LayoutDashboard, label: "Dashboard", path: "/" },
  { icon: Bot, label: "Bots", path: "/bots" },
  { icon: Users, label: "Users", path: "/users" },
  { icon: Image, label: "Media", path: "/media" },
  { icon: BarChart3, label: "Analytics", path: "/analytics" },
  { icon: Send, label: "Campaigns", path: "/campaigns" },
  { icon: Settings, label: "Settings", path: "/settings" },
];

export function Sidebar() {
  const [isHovered, setIsHovered] = useState(false);
  const location = useLocation();

  return (
    <>
      {/* Hover trigger zone - always visible on left edge */}
      <div
        className="fixed left-0 top-0 w-4 h-screen z-40"
        onMouseEnter={() => setIsHovered(true)}
      />
      
      {/* Sidebar */}
      <AnimatePresence>
        {isHovered && (
          <motion.aside
            initial={{ x: -240 }}
            animate={{ x: 0 }}
            exit={{ x: -240 }}
            transition={{ duration: 0.2, ease: "easeInOut" }}
            className="fixed left-0 top-0 h-screen w-60 bg-sidebar border-r border-sidebar-border flex flex-col z-50 shadow-xl"
            onMouseLeave={() => setIsHovered(false)}
          >
            {/* Logo */}
            <div className="h-16 flex items-center px-4 border-b border-sidebar-border">
              <div className="flex items-center gap-3">
                <div className="relative">
                  <div className="w-10 h-10 rounded-xl bg-gradient-primary flex items-center justify-center shadow-glow-sm">
                    <Sparkles className="w-5 h-5 text-primary-foreground" />
                  </div>
                  <div className="absolute -inset-1 bg-gradient-primary opacity-20 blur-lg rounded-xl" />
                </div>
                <span className="font-semibold text-lg text-foreground">
                  FlowBot
                </span>
              </div>
            </div>

            {/* Navigation */}
            <nav className="flex-1 py-4 px-2 space-y-1 overflow-y-auto">
              {navItems.map((item) => {
                const isActive = location.pathname === item.path;
                return (
                  <NavLink
                    key={item.path}
                    to={item.path}
                    className={cn(
                      "flex items-center gap-3 px-3 py-2.5 rounded-lg transition-all duration-200 group relative",
                      isActive
                        ? "bg-primary/10 text-primary"
                        : "text-sidebar-foreground hover:bg-sidebar-accent hover:text-sidebar-accent-foreground"
                    )}
                  >
                    {isActive && (
                      <motion.div
                        layoutId="activeNav"
                        className="absolute left-0 top-1/2 -translate-y-1/2 w-1 h-6 bg-primary rounded-r-full"
                        transition={{ type: "spring", stiffness: 300, damping: 30 }}
                      />
                    )}
                    <item.icon className="w-5 h-5 shrink-0" />
                    <span className="text-sm font-medium">{item.label}</span>
                  </NavLink>
                );
              })}
            </nav>
          </motion.aside>
        )}
      </AnimatePresence>
    </>
  );
}
