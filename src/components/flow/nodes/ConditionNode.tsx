import { memo } from "react";
import { Handle, Position, NodeProps } from "@xyflow/react";
import { GitBranch } from "lucide-react";

export const ConditionNode = memo(({ data, selected }: NodeProps) => {
  const conditionType = data.conditionType as string;
  const conditionValue = data.conditionValue as string;
  const variableName = data.variableName as string;
  
  const getConditionDisplay = () => {
    switch (conditionType) {
      case "has_tag":
        return conditionValue ? `has_tag: ${conditionValue}` : "has_tag: ?";
      case "variable_equals":
        return variableName && conditionValue 
          ? `${variableName} == "${conditionValue}"` 
          : "variable == value";
      case "variable_exists":
        return variableName ? `${variableName} exists` : "variable exists";
      case "variable_not_exists":
        return variableName ? `${variableName} not exists` : "variable not exists";
      case "variable_gt":
        return variableName ? `${variableName} > ${conditionValue || "?"}` : "variable > value";
      case "variable_gte":
        return variableName ? `${variableName} >= ${conditionValue || "?"}` : "variable >= value";
      case "variable_lt":
        return variableName ? `${variableName} < ${conditionValue || "?"}` : "variable < value";
      case "variable_lte":
        return variableName ? `${variableName} <= ${conditionValue || "?"}` : "variable <= value";
      default:
        return "No condition";
    }
  };

  return (
    <div
      className={`
        min-w-[200px] max-w-[280px] rounded-xl border-2 transition-all duration-200
        ${selected ? "border-warning shadow-[0_0_20px_hsl(38_92%_50%_/_0.3)]" : "border-flow-node-border"}
        bg-flow-node
      `}
    >
      <Handle
        type="target"
        position={Position.Top}
        className="!bg-warning !border-background !w-3 !h-3"
      />
      
      <div className="px-4 py-3 border-b border-flow-node-border flex items-center gap-2">
        <div className="w-6 h-6 rounded-md bg-warning/20 flex items-center justify-center">
          <GitBranch className="w-3.5 h-3.5 text-warning" />
        </div>
        <span className="text-sm font-medium text-foreground">{data.label as string}</span>
      </div>
      
      <div className="px-4 py-3">
        <code className="text-xs text-muted-foreground font-mono bg-secondary/50 px-2 py-1 rounded">
          {getConditionDisplay()}
        </code>
      </div>
      
      <div className="px-4 pb-3 flex justify-between text-[10px]">
        <span className="text-success font-medium">TRUE</span>
        <span className="text-destructive font-medium">FALSE</span>
      </div>
      
      <Handle
        type="source"
        position={Position.Bottom}
        id="yes"
        style={{ left: "25%" }}
        className="!bg-success !border-background !w-3 !h-3"
      />
      <Handle
        type="source"
        position={Position.Bottom}
        id="no"
        style={{ left: "75%" }}
        className="!bg-destructive !border-background !w-3 !h-3"
      />
    </div>
  );
});

ConditionNode.displayName = "ConditionNode";
