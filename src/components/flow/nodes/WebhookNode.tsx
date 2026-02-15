import { memo } from "react";
import { Handle, Position, NodeProps } from "@xyflow/react";
import { Webhook } from "lucide-react";

export const WebhookNode = memo(({ data, selected }: NodeProps) => {
  return (
    <div
      className={`
        min-w-[200px] max-w-[280px] rounded-xl border-2 transition-all duration-200
        ${selected ? "border-destructive shadow-[0_0_20px_hsl(0_72%_51%_/_0.3)]" : "border-flow-node-border"}
        bg-flow-node
      `}
    >
      <Handle
        type="target"
        position={Position.Top}
        className="!bg-destructive !border-background !w-3 !h-3"
      />
      
      <div className="px-4 py-3 border-b border-flow-node-border flex items-center gap-2">
        <div className="w-6 h-6 rounded-md bg-destructive/20 flex items-center justify-center">
          <Webhook className="w-3.5 h-3.5 text-destructive" />
        </div>
        <span className="text-sm font-medium text-foreground">{data.label as string}</span>
      </div>
      
      <div className="px-4 py-3">
        <div className="flex flex-col gap-1">
          <span className="text-xs bg-destructive/20 text-destructive px-2 py-0.5 rounded w-fit">
            {(data.method as string) || "POST"}
          </span>
          <code className="text-xs text-muted-foreground font-mono truncate">
            {(data.url as string) || "https://..."}
          </code>
        </div>
      </div>
      
      <Handle
        type="source"
        position={Position.Bottom}
        className="!bg-destructive !border-background !w-3 !h-3"
      />
    </div>
  );
});

WebhookNode.displayName = "WebhookNode";
