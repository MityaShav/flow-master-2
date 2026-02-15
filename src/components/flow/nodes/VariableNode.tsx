import { memo } from "react";
import { Handle, Position, NodeProps } from "@xyflow/react";
import { Variable } from "lucide-react";

export const VariableNode = memo(({ data, selected }: NodeProps) => {
  return (
    <div
      className={`
        min-w-[200px] max-w-[280px] rounded-xl border-2 transition-all duration-200
        ${selected ? "border-primary shadow-glow" : "border-flow-node-border"}
        bg-flow-node
      `}
    >
      <Handle
        type="target"
        position={Position.Top}
        className="!bg-primary !border-background !w-3 !h-3"
      />
      
      <div className="px-4 py-3 border-b border-flow-node-border flex items-center gap-2">
        <div className="w-6 h-6 rounded-md bg-primary/20 flex items-center justify-center">
          <Variable className="w-3.5 h-3.5 text-primary" />
        </div>
        <span className="text-sm font-medium text-foreground">{data.label as string}</span>
      </div>
      
      <div className="px-4 py-3">
        <div className="flex items-center gap-2">
          <code className="text-xs text-muted-foreground font-mono bg-secondary/50 px-2 py-1 rounded">
            {(data.operation as string) || "set"}: {(data.variableName as string) || "variable"}
          </code>
        </div>
      </div>
      
      <Handle
        type="source"
        position={Position.Bottom}
        className="!bg-primary !border-background !w-3 !h-3"
      />
    </div>
  );
});

VariableNode.displayName = "VariableNode";
