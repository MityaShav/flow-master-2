import { memo } from "react";
import { Handle, Position, NodeProps } from "@xyflow/react";
import { CheckSquare, Square, Check } from "lucide-react";

interface ChecklistItem {
  id: string;
  label: string;
  value: string;
  linkedTag: string;
}

export const ChecklistNode = memo(({ data, selected }: NodeProps) => {
  const items = (data.checklistItems as ChecklistItem[]) || [];
  const draftVariable = (data.draftVariable as string) || "";
  const doneButtonLabel = (data.doneButtonLabel as string) || "Done";
  const selectedIcon = (data.selectedIcon as string) || "☑";
  const unselectedIcon = (data.unselectedIcon as string) || "☐";
  
  return (
    <div
      className={`
        min-w-[220px] max-w-[300px] rounded-xl border-2 transition-all duration-200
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
          <CheckSquare className="w-3.5 h-3.5 text-[hsl(280_85%_60%)]" />
        </div>
        <span className="text-sm font-medium text-foreground">{data.label as string}</span>
        <span className="text-[10px] px-1.5 py-0.5 rounded bg-[hsl(280_85%_60%)]/20 text-[hsl(280_85%_60%)] ml-auto">
          Interactive
        </span>
      </div>
      
      <div className="px-4 py-3 space-y-2">
        {(data.content as string) && (
          <p className="text-xs text-muted-foreground line-clamp-2 whitespace-pre-wrap mb-2">
            {data.content as string}
          </p>
        )}
        
        {items.length > 0 ? (
          <div className="space-y-1.5">
            {items.slice(0, 4).map((item, index) => (
              <div
                key={item.id}
                className="flex items-center gap-2 px-2 py-1.5 rounded-md bg-secondary/50 text-xs"
              >
                <span className="opacity-70">{index % 2 === 0 ? selectedIcon : unselectedIcon}</span>
                <span className="text-foreground">{item.label}</span>
                {item.linkedTag && (
                  <span className="ml-auto text-[10px] text-muted-foreground bg-muted px-1 rounded">
                    {item.linkedTag}
                  </span>
                )}
              </div>
            ))}
            {items.length > 4 && (
              <div className="text-[10px] text-muted-foreground text-center">
                +{items.length - 4} more items
              </div>
            )}
          </div>
        ) : (
          <div className="text-xs text-muted-foreground italic">
            No checkbox items configured
          </div>
        )}
        
        {/* Done button preview */}
        <div className="mt-3 pt-2 border-t border-border/50">
          <div className="flex items-center justify-center gap-1 px-3 py-1.5 rounded-md bg-primary/20 text-primary text-xs font-medium">
            <Check className="w-3 h-3" />
            {doneButtonLabel}
          </div>
        </div>
        
        {draftVariable && (
          <div className="text-[10px] text-muted-foreground text-center mt-1">
            Draft: <code className="bg-muted px-1 rounded">{draftVariable}</code>
          </div>
        )}
      </div>
      
      <Handle
        type="source"
        position={Position.Bottom}
        className="!bg-[hsl(280_85%_60%)] !border-background !w-3 !h-3"
      />
    </div>
  );
});

ChecklistNode.displayName = "ChecklistNode";
