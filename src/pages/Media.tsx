import { MainLayout } from "@/components/layout/MainLayout";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Upload, Search, Grid, List, Image, FileText, Film, MoreVertical } from "lucide-react";
import { motion } from "framer-motion";
import { cn } from "@/lib/utils";
import { useState } from "react";

const mediaItems = [
  { id: 1, name: "welcome-banner.jpg", type: "image", size: "2.4 MB", date: "Dec 20, 2025" },
  { id: 2, name: "product-guide.pdf", type: "document", size: "1.8 MB", date: "Dec 18, 2025" },
  { id: 3, name: "promo-video.mp4", type: "video", size: "15.2 MB", date: "Dec 15, 2025" },
  { id: 4, name: "logo.png", type: "image", size: "256 KB", date: "Dec 12, 2025" },
  { id: 5, name: "faq-infographic.jpg", type: "image", size: "1.2 MB", date: "Dec 10, 2025" },
  { id: 6, name: "terms.pdf", type: "document", size: "450 KB", date: "Dec 8, 2025" },
];

const typeIcons = {
  image: Image,
  document: FileText,
  video: Film,
};

const typeColors = {
  image: "text-primary bg-primary/10",
  document: "text-warning bg-warning/10",
  video: "text-success bg-success/10",
};

export default function Media() {
  const [viewMode, setViewMode] = useState<"grid" | "list">("grid");

  return (
    <MainLayout title="Media Library" subtitle="Manage your images, documents, and videos">
      <div className="space-y-6">
        {/* Header actions */}
        <div className="flex flex-col sm:flex-row gap-4 items-start sm:items-center justify-between">
          <div className="relative flex-1 max-w-md">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
            <Input placeholder="Search media..." className="pl-9" />
          </div>
          <div className="flex items-center gap-2">
            <div className="flex items-center border border-border rounded-lg p-1">
              <Button
                variant={viewMode === "grid" ? "secondary" : "ghost"}
                size="icon"
                className="h-8 w-8"
                onClick={() => setViewMode("grid")}
              >
                <Grid className="w-4 h-4" />
              </Button>
              <Button
                variant={viewMode === "list" ? "secondary" : "ghost"}
                size="icon"
                className="h-8 w-8"
                onClick={() => setViewMode("list")}
              >
                <List className="w-4 h-4" />
              </Button>
            </div>
            <Button size="sm" className="gap-2">
              <Upload className="w-4 h-4" />
              Upload
            </Button>
          </div>
        </div>

        {/* Media grid/list */}
        {viewMode === "grid" ? (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-6 gap-4"
          >
            {mediaItems.map((item, index) => {
              const Icon = typeIcons[item.type as keyof typeof typeIcons];
              return (
                <motion.div
                  key={item.id}
                  initial={{ opacity: 0, scale: 0.9 }}
                  animate={{ opacity: 1, scale: 1 }}
                  transition={{ delay: index * 0.05 }}
                  className="glass rounded-xl p-4 hover:border-primary/30 transition-all cursor-pointer group"
                >
                  <div
                    className={cn(
                      "aspect-square rounded-lg flex items-center justify-center mb-3",
                      typeColors[item.type as keyof typeof typeColors]
                    )}
                  >
                    <Icon className="w-10 h-10" />
                  </div>
                  <p className="text-sm font-medium text-foreground truncate">{item.name}</p>
                  <p className="text-xs text-muted-foreground">{item.size}</p>
                </motion.div>
              );
            })}
          </motion.div>
        ) : (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            className="glass rounded-xl overflow-hidden"
          >
            <table className="w-full">
              <thead>
                <tr className="border-b border-border">
                  <th className="text-left py-4 px-6 text-sm font-medium text-muted-foreground">Name</th>
                  <th className="text-left py-4 px-6 text-sm font-medium text-muted-foreground hidden sm:table-cell">Type</th>
                  <th className="text-left py-4 px-6 text-sm font-medium text-muted-foreground hidden md:table-cell">Size</th>
                  <th className="text-left py-4 px-6 text-sm font-medium text-muted-foreground hidden lg:table-cell">Date</th>
                  <th className="text-right py-4 px-6 text-sm font-medium text-muted-foreground">Actions</th>
                </tr>
              </thead>
              <tbody>
                {mediaItems.map((item) => {
                  const Icon = typeIcons[item.type as keyof typeof typeIcons];
                  return (
                    <tr key={item.id} className="border-b border-border/50 hover:bg-secondary/30 transition-colors">
                      <td className="py-4 px-6">
                        <div className="flex items-center gap-3">
                          <div
                            className={cn(
                              "w-10 h-10 rounded-lg flex items-center justify-center",
                              typeColors[item.type as keyof typeof typeColors]
                            )}
                          >
                            <Icon className="w-5 h-5" />
                          </div>
                          <span className="font-medium text-foreground">{item.name}</span>
                        </div>
                      </td>
                      <td className="py-4 px-6 text-sm text-muted-foreground capitalize hidden sm:table-cell">
                        {item.type}
                      </td>
                      <td className="py-4 px-6 text-sm text-muted-foreground hidden md:table-cell">
                        {item.size}
                      </td>
                      <td className="py-4 px-6 text-sm text-muted-foreground hidden lg:table-cell">
                        {item.date}
                      </td>
                      <td className="py-4 px-6 text-right">
                        <Button variant="ghost" size="icon">
                          <MoreVertical className="w-4 h-4" />
                        </Button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </motion.div>
        )}
      </div>
    </MainLayout>
  );
}
