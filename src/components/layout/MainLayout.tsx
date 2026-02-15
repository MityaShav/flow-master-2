import { ReactNode } from "react";
import { Sidebar } from "./Sidebar";
import { Header } from "./Header";

interface MainLayoutProps {
  children: ReactNode;
  title: string;
  subtitle?: string;
  fullWidth?: boolean;
}

export function MainLayout({ children, title, subtitle, fullWidth = false }: MainLayoutProps) {
  return (
    <div className="min-h-screen bg-background">
      <Sidebar />
      {/* No left padding since sidebar is now hover-triggered */}
      <div className="transition-all duration-200">
        <Header title={title} subtitle={subtitle} />
        <main className={fullWidth ? "p-0" : "p-6"}>
          {children}
        </main>
      </div>
    </div>
  );
}
