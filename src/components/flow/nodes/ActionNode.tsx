import { memo } from "react";
import { Handle, Position, NodeProps } from "@xyflow/react";
import { Zap } from "lucide-react";

export const ActionNode = memo(({ data, selected }: NodeProps) => {
  const actionType = data.actionType as string;
  const variableName = data.variableName as string;
  const variableValue = data.variableValue as string;
  const incrementBy = data.incrementBy as number;
  const tagName = data.tagName as string;
  
  const getActionDisplay = () => {
    switch (actionType) {
      case "set_variable":
        return variableName && variableValue 
          ? `${variableName} = "${variableValue}"` 
          : "set_variable";
      case "increment_variable":
        return variableName 
          ? `${variableName} += ${incrementBy || 1}` 
          : "increment_variable";
      case "add_tag":
        return tagName ? `+tag: ${tagName}` : "add_tag";
      case "remove_tag":
        return tagName ? `-tag: ${tagName}` : "remove_tag";
      default:
        return "No action";
    }
  };

  return (
    <div
      className={`
        min-w-[200px] max-w-[280px] rounded-xl border-2 transition-all duration-200
        ${selected ? "border-[hsl(280_85%_60%)] shadow-[0_0_20px_hsl(280_85%_60%_/_0.3)]" : "border-flow-node-border"}
        bg-flow-node
      `}
    >
      <Handle
        type="target"
        position={Position.Top}
        className="!bg-[hsl(280_85%_60%)] !border-background !w-3 !h-3"
      />
      
      <div className="px-4 py-3 border-b border-flow-node-border flex items-center gap-2">
        <div className="w-6 h-6 rounded-md bg-[hsl(280_85%_60%)]/20 flex items-center justify-center">
          <Zap className="w-3.5 h-3.5 text-[hsl(280_85%_60%)]" />
        </div>
        <span className="text-sm font-medium text-foreground">{data.label as string}</span>
      </div>
      
      <div className="px-4 py-3">
        <code className="text-xs text-muted-foreground font-mono bg-secondary/50 px-2 py-1 rounded">
          {getActionDisplay()}
        </code>
      </div>
      
      <Handle
        type="source"
        position={Position.Bottom}
        className="!bg-[hsl(280_85%_60%)] !border-background !w-3 !h-3"
      />
    </div>
  );
});

ActionNode.displayName = "ActionNode";
