import { memo } from "react";
import { Handle, Position, NodeProps } from "@xyflow/react";
import { MessageSquare, Image, Send, Clock } from "lucide-react";

interface NodeButton {
  id: string;
  label: string;
  targetNodeId?: string;
  addTags?: string[];
  removeTags?: string[];
}

export const MessageNode = memo(({ data, selected }: NodeProps) => {
  const buttons = (data.buttons as NodeButton[]) || [];
  const imageUrl = data.imageUrl as string;
  const messageMode = (data.messageMode as string) || "send";
  const inputTimeout = data.inputTimeout as number;
  const inputTimeoutUnit = data.inputTimeoutUnit as string;
  
  const isInputMode = messageMode === "input";
  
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
        <div className={`w-6 h-6 rounded-md flex items-center justify-center ${isInputMode ? "bg-warning/20" : "bg-success/20"}`}>
          {isInputMode ? (
            <Clock className="w-3.5 h-3.5 text-warning" />
          ) : (
            <Send className="w-3.5 h-3.5 text-success" />
          )}
        </div>
        <span className="text-sm font-medium text-foreground">{data.label as string}</span>
        <span className={`text-[10px] px-1.5 py-0.5 rounded ${isInputMode ? "bg-warning/20 text-warning" : "bg-success/20 text-success"}`}>
          {isInputMode ? "Input" : "Send"}
        </span>
        {imageUrl && (
          <Image className="w-3.5 h-3.5 text-muted-foreground ml-auto" />
        )}
      </div>
      
      {imageUrl && (
        <div className="px-2 pt-2">
          <img 
            src={imageUrl} 
            alt="Message image" 
            className="w-full h-20 object-cover rounded-md"
          />
        </div>
      )}
      
      <div className="px-4 py-3">
        <p className="text-xs text-muted-foreground line-clamp-3 whitespace-pre-wrap">
          {data.content as string || "No content"}
        </p>
        
        {isInputMode && inputTimeout > 0 && (
          <div className="mt-2 flex items-center gap-1 text-[10px] text-warning">
            <Clock className="w-3 h-3" />
            <span>Timeout: {inputTimeout} {inputTimeoutUnit}</span>
          </div>
        )}
        
        {buttons.length > 0 && (
          <div className="mt-3 flex flex-wrap gap-1.5">
            {buttons.map((btn) => (
              <span
                key={btn.id}
                className="inline-flex items-center px-2 py-1 text-[10px] font-medium rounded-md bg-primary/20 text-primary border border-primary/30"
              >
                {btn.label}
              </span>
            ))}
          </div>
        )}
      </div>
      
      <Handle
        type="source"
        position={Position.Bottom}
        className="!bg-primary !border-background !w-3 !h-3"
      />
    </div>
  );
});

MessageNode.displayName = "MessageNode";
