import { motion } from "framer-motion";
import { X, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Edge } from "@xyflow/react";

const edgeColors = [
  { name: "Cyan", value: "hsl(187 85% 53%)" },
  { name: "Green", value: "hsl(142 76% 46%)" },
  { name: "Orange", value: "hsl(38 92% 50%)" },
  { name: "Purple", value: "hsl(280 85% 60%)" },
  { name: "Blue", value: "hsl(217 91% 60%)" },
  { name: "Pink", value: "hsl(330 80% 60%)" },
  { name: "White", value: "hsl(0 0% 90%)" },
];

interface EdgeColorPickerProps {
  edge: Edge;
  onColorChange: (color: string) => void;
  onDelete: () => void;
  onClose: () => void;
}

export function EdgeColorPicker({ edge, onColorChange, onDelete, onClose }: EdgeColorPickerProps) {
  const currentColor = edge.style?.stroke as string;

  return (
    <motion.div
      initial={{ opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, y: 10 }}
      className="absolute top-4 right-4 z-20"
    >
      <div className="glass-strong rounded-xl p-3 flex items-center gap-3">
        <span className="text-sm text-muted-foreground">Edge color:</span>
        <div className="flex items-center gap-2">
          {edgeColors.map((color) => (
            <button
              key={color.name}
              title={color.name}
              className={`w-6 h-6 rounded-full border-2 transition-all ${
                currentColor === color.value ? "border-white scale-110" : "border-transparent"
              }`}
              style={{ backgroundColor: color.value }}
              onClick={() => onColorChange(color.value)}
            />
          ))}
        </div>
        
        <div className="w-px h-6 bg-border" />
        
        <Button
          variant="ghost"
          size="icon"
          className="h-8 w-8 text-destructive hover:text-destructive hover:bg-destructive/10"
          onClick={onDelete}
          title="Delete edge (Delete key)"
        >
          <Trash2 className="w-4 h-4" />
        </Button>
        
        <Button
          variant="ghost"
          size="icon"
          className="h-8 w-8"
          onClick={onClose}
          title="Close"
        >
          <X className="w-4 h-4" />
        </Button>
      </div>
      
      <p className="text-xs text-muted-foreground text-center mt-2">
        Press Delete or Backspace to remove • Hold Ctrl to multi-select nodes
      </p>
    </motion.div>
  );
}
