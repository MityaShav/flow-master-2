import { memo } from "react";
import { Handle, Position, NodeProps } from "@xyflow/react";
import { Play } from "lucide-react";

export const StartNode = memo(({ data, selected }: NodeProps) => {
  return (
    <div
      className={`
        w-20 h-20 rounded-full border-2 transition-all duration-200 flex items-center justify-center
        ${selected ? "border-primary shadow-glow" : "border-flow-node-border"}
        bg-gradient-primary
      `}
    >
      <Play className="w-8 h-8 text-primary-foreground ml-1" />
      
      <Handle
        type="source"
        position={Position.Bottom}
        className="!bg-primary-foreground !border-primary !w-3 !h-3"
      />
    </div>
  );
});

StartNode.displayName = "StartNode";
