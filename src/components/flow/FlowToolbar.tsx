import { useState, useCallback } from "react";
import { motion } from "framer-motion";
import { useReactFlow } from "@xyflow/react";
import {
  MessageSquare,
  GitBranch,
  Zap,
  Clock,
  Webhook,
  Save,
  Play,
  Loader2,
  StickyNote,
  AlertCircle,
  ChevronDown,
  ChevronUp,
  Plus,
  X,
  CheckSquare,
  Copy,
  Clipboard,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Separator } from "@/components/ui/separator";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Switch } from "@/components/ui/switch";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { useFlowContext, NodeType } from "./FlowContext";
import { useFlowClipboard } from "@/hooks/useFlowClipboard";
import { toast } from "sonner";

const nodeTools: { icon: typeof MessageSquare; label: string; color: string; type: NodeType }[] = [
  { icon: MessageSquare, label: "Message", color: "text-success", type: "message" },
  { icon: GitBranch, label: "Condition", color: "text-warning", type: "condition" },
  { icon: Zap, label: "Action", color: "text-[hsl(280_85%_60%)]", type: "action" },
  { icon: CheckSquare, label: "Checklist", color: "text-[hsl(280_85%_60%)]", type: "checklist" },
  { icon: Clock, label: "Delay", color: "text-muted-foreground", type: "delay" },
  { icon: Webhook, label: "Webhook", color: "text-destructive", type: "webhook" },
];

const edgeColors = [
  { name: "Cyan", value: "hsl(187 85% 53%)" },
  { name: "Green", value: "hsl(142 76% 46%)" },
  { name: "Orange", value: "hsl(38 92% 50%)" },
  { name: "Purple", value: "hsl(280 85% 60%)" },
  { name: "Blue", value: "hsl(217 91% 60%)" },
  { name: "Pink", value: "hsl(330 80% 60%)" },
  { name: "White", value: "hsl(0 0% 90%)" },
];

export function FlowToolbar() {
  const { 
    addNode, 
    setSimulationOpen, 
    saveFlow, 
    isSaving, 
    flowName, 
    edgeColor, 
    setEdgeColor, 
    hasUnsavedChanges,
    flowNotes,
    updateFlowNotes,
    unknownInputHandler,
    updateUnknownInputHandler,
    nodes,
    setNodes,
  } = useFlowContext();

  const reactFlowInstance = useReactFlow();

  const getViewportCenter = useCallback(() => {
    try {
      const viewport = reactFlowInstance.getViewport();
      const viewportWidth = window.innerWidth * 0.7;
      const viewportHeight = window.innerHeight - 100;
      return {
        x: (-viewport.x + viewportWidth / 2) / viewport.zoom,
        y: (-viewport.y + viewportHeight / 2) / viewport.zoom,
      };
    } catch {
      return { x: 400, y: 300 };
    }
  }, [reactFlowInstance]);

  const { copySelectedNodes, pasteNodes, hasCopiedData, copiedCount } = useFlowClipboard(
    nodes,
    setNodes,
    getViewportCenter
  );

  const [notesOpen, setNotesOpen] = useState(false);
  const [handlerOpen, setHandlerOpen] = useState(false);
  const [localNotes, setLocalNotes] = useState(flowNotes);
  const [localHandler, setLocalHandler] = useState(unknownInputHandler);
  const [isSavingNotes, setIsSavingNotes] = useState(false);
  const [isSavingHandler, setIsSavingHandler] = useState(false);

  const hasSelectedNodes = nodes.some((n) => n.selected);

  const handleAddNode = (type: NodeType) => {
    addNode(type);
    toast.success(`${type.charAt(0).toUpperCase() + type.slice(1)} node added`);
  };

  const handleSave = async () => {
    await saveFlow();
    toast.success("Flow saved");
  };

  const handleSimulate = () => {
    setSimulationOpen(true);
  };

  const handleSaveNotes = async () => {
    setIsSavingNotes(true);
    const success = await updateFlowNotes(localNotes);
    setIsSavingNotes(false);
    if (success) {
      toast.success("Notes saved");
    }
  };

  const handleSaveHandler = async () => {
    setIsSavingHandler(true);
    const success = await updateUnknownInputHandler(localHandler);
    setIsSavingHandler(false);
    if (success) {
      toast.success("Unknown input handler saved");
    }
  };

  const addHandlerButton = () => {
    setLocalHandler(prev => ({
      ...prev,
      buttons: [...prev.buttons, { id: `btn-${Date.now()}`, label: "Button", targetNodeId: undefined }]
    }));
  };

  const updateHandlerButton = (id: string, updates: { label?: string; targetNodeId?: string }) => {
    setLocalHandler(prev => ({
      ...prev,
      buttons: prev.buttons.map(b => b.id === id ? { ...b, ...updates } : b)
    }));
  };

  const removeHandlerButton = (id: string) => {
    setLocalHandler(prev => ({
      ...prev,
      buttons: prev.buttons.filter(b => b.id !== id)
    }));
  };

  // Sync local state with context when panels open
  const handleNotesOpen = (open: boolean) => {
    if (open) setLocalNotes(flowNotes);
    setNotesOpen(open);
  };

  const handleHandlerOpen = (open: boolean) => {
    if (open) setLocalHandler(unknownInputHandler);
    setHandlerOpen(open);
  };

  return (
    <motion.div
      initial={{ opacity: 0, y: -20 }}
      animate={{ opacity: 1, y: 0 }}
      className="absolute top-4 left-4 z-10"
    >
      <div className="glass-strong rounded-xl p-2 flex items-center gap-2">
        {/* Node tools */}
        <div className="flex items-center gap-1">
          {nodeTools.map((tool) => (
            <Button
              key={tool.label}
              variant="ghost"
              size="sm"
              className="flex flex-col items-center gap-1 h-auto py-2 px-3 hover:bg-secondary"
              title={`Add ${tool.label} node`}
              onClick={() => handleAddNode(tool.type)}
            >
              <tool.icon className={`w-5 h-5 ${tool.color}`} />
              <span className="text-[10px] text-muted-foreground">{tool.label}</span>
            </Button>
          ))}
        </div>

        <Separator orientation="vertical" className="h-10" />

        {/* Copy/Paste */}
        <div className="flex items-center gap-1">
          <Button
            variant="ghost"
            size="sm"
            className="flex flex-col items-center gap-1 h-auto py-2 px-3 hover:bg-secondary"
            title="Copy selected nodes (Ctrl+C)"
            onClick={copySelectedNodes}
            disabled={!hasSelectedNodes}
          >
            <Copy className={`w-5 h-5 ${hasSelectedNodes ? 'text-primary' : 'text-muted-foreground'}`} />
            <span className="text-[10px] text-muted-foreground">Copy</span>
          </Button>
          <Button
            variant="ghost"
            size="sm"
            className="flex flex-col items-center gap-1 h-auto py-2 px-3 hover:bg-secondary"
            title={`Paste nodes (Ctrl+V)${hasCopiedData ? ` - ${copiedCount} copied` : ''}`}
            onClick={pasteNodes}
            disabled={!hasCopiedData}
          >
            <Clipboard className={`w-5 h-5 ${hasCopiedData ? 'text-success' : 'text-muted-foreground'}`} />
            <span className="text-[10px] text-muted-foreground">Paste</span>
          </Button>
        </div>

        <Separator orientation="vertical" className="h-10" />

        {/* Default Edge Color Picker */}
        <Popover>
          <PopoverTrigger asChild>
            <Button
              variant="ghost"
              size="sm"
              className="flex flex-col items-center gap-1 h-auto py-2 px-3 hover:bg-secondary"
              title="Default color for new lines"
            >
              <div className="w-5 h-5 rounded-full border-2 border-muted" style={{ backgroundColor: edgeColor }} />
              <span className="text-[10px] text-muted-foreground">New Lines</span>
            </Button>
          </PopoverTrigger>
          <PopoverContent className="w-auto p-2" align="start">
            <p className="text-xs text-muted-foreground mb-2">Default color for new connections</p>
            <div className="flex flex-wrap gap-2">
              {edgeColors.map((color) => (
                <button
                  key={color.name}
                  title={color.name}
                  className={`w-8 h-8 rounded-full border-2 transition-all ${
                    edgeColor === color.value ? "border-white scale-110" : "border-transparent"
                  }`}
                  style={{ backgroundColor: color.value }}
                  onClick={() => setEdgeColor(color.value)}
                />
              ))}
            </div>
            <p className="text-xs text-muted-foreground mt-2">Click an existing line to change its color</p>
          </PopoverContent>
        </Popover>

        <Separator orientation="vertical" className="h-10" />

        {/* Notes */}
        <Popover open={notesOpen} onOpenChange={handleNotesOpen}>
          <PopoverTrigger asChild>
            <Button
              variant="ghost"
              size="sm"
              className="flex flex-col items-center gap-1 h-auto py-2 px-3 hover:bg-secondary"
              title="Flow notes"
            >
              <StickyNote className="w-5 h-5 text-warning" />
              <span className="text-[10px] text-muted-foreground">Notes</span>
            </Button>
          </PopoverTrigger>
          <PopoverContent className="w-80" align="start">
            <div className="space-y-3">
              <div className="flex items-center justify-between">
                <Label className="text-sm font-medium">Flow Notes</Label>
                <Button
                  size="sm"
                  variant="outline"
                  onClick={handleSaveNotes}
                  disabled={isSavingNotes}
                  className="h-7 text-xs"
                >
                  {isSavingNotes ? "Saving..." : "Save"}
                </Button>
              </div>
              <Textarea
                value={localNotes}
                onChange={(e) => setLocalNotes(e.target.value)}
                placeholder="Add notes about this flow, variable descriptions, etc..."
                rows={6}
                className="resize-none"
              />
              <p className="text-xs text-muted-foreground">
                Document your flow: variable meanings, logic notes, etc.
              </p>
            </div>
          </PopoverContent>
        </Popover>

        {/* Unknown Input Handler */}
        <Popover open={handlerOpen} onOpenChange={handleHandlerOpen}>
          <PopoverTrigger asChild>
            <Button
              variant="ghost"
              size="sm"
              className="flex flex-col items-center gap-1 h-auto py-2 px-3 hover:bg-secondary"
              title="Unknown input handler"
            >
              <AlertCircle className={`w-5 h-5 ${localHandler.enabled ? 'text-success' : 'text-muted-foreground'}`} />
              <span className="text-[10px] text-muted-foreground">Fallback</span>
            </Button>
          </PopoverTrigger>
          <PopoverContent className="w-96" align="start">
            <div className="space-y-4">
              <div className="flex items-center justify-between">
                <Label className="text-sm font-medium">Unknown Input Handler</Label>
                <Button
                  size="sm"
                  variant="outline"
                  onClick={handleSaveHandler}
                  disabled={isSavingHandler}
                  className="h-7 text-xs"
                >
                  {isSavingHandler ? "Saving..." : "Save"}
                </Button>
              </div>
              
              <div className="flex items-center justify-between p-3 bg-secondary/30 rounded-lg">
                <div>
                  <p className="text-sm font-medium">Enable Handler</p>
                  <p className="text-xs text-muted-foreground">
                    Respond to unexpected user input
                  </p>
                </div>
                <Switch
                  checked={localHandler.enabled}
                  onCheckedChange={(checked) =>
                    setLocalHandler(prev => ({ ...prev, enabled: checked }))
                  }
                />
              </div>

              {localHandler.enabled && (
                <>
                  <div className="space-y-2">
                    <Label className="text-xs">Fallback Message</Label>
                    <Textarea
                      value={localHandler.message}
                      onChange={(e) =>
                        setLocalHandler(prev => ({ ...prev, message: e.target.value }))
                      }
                      placeholder="Enter the message to send..."
                      rows={2}
                      className="resize-none"
                    />
                    <p className="text-xs text-muted-foreground">
                      Variables: {"{{user.first_name}}"}, {"{{user.username}}"}
                    </p>
                  </div>

                  <div className="space-y-2">
                    <div className="flex items-center justify-between">
                      <Label className="text-xs">Buttons (optional)</Label>
                      <Button
                        variant="outline"
                        size="sm"
                        onClick={addHandlerButton}
                        className="h-6 text-xs gap-1"
                      >
                        <Plus className="w-3 h-3" />
                        Add
                      </Button>
                    </div>
                    {localHandler.buttons.map((button) => (
                      <div key={button.id} className="flex items-center gap-2">
                        <Input
                          value={button.label}
                          onChange={(e) => updateHandlerButton(button.id, { label: e.target.value })}
                          placeholder="Button text"
                          className="h-8 text-xs"
                        />
                        <Select
                          value={button.targetNodeId || "none"}
                          onValueChange={(value) => updateHandlerButton(button.id, { targetNodeId: value === "none" ? undefined : value })}
                        >
                          <SelectTrigger className="h-8 w-32 text-xs">
                            <SelectValue placeholder="Link to..." />
                          </SelectTrigger>
                          <SelectContent>
                            <SelectItem value="none">No link</SelectItem>
                            {nodes.filter(n => n.type !== 'start').map(node => (
                              <SelectItem key={node.id} value={node.id}>
                                {(node.data as any)?.label || node.id}
                              </SelectItem>
                            ))}
                          </SelectContent>
                        </Select>
                        <Button
                          variant="ghost"
                          size="icon"
                          onClick={() => removeHandlerButton(button.id)}
                          className="h-8 w-8"
                        >
                          <X className="w-3 h-3" />
                        </Button>
                      </div>
                    ))}
                  </div>
                </>
              )}
            </div>
          </PopoverContent>
        </Popover>

        <Separator orientation="vertical" className="h-10" />

        {/* Save & Run */}
        <div className="flex items-center gap-2">
          <Button 
            variant={hasUnsavedChanges ? "default" : "outline"} 
            size="sm" 
            className="gap-2" 
            onClick={handleSave} 
            disabled={isSaving}
          >
            {isSaving ? <Loader2 className="w-4 h-4 animate-spin" /> : <Save className="w-4 h-4" />}
            {isSaving ? "Saving..." : hasUnsavedChanges ? "Save*" : "Saved"}
          </Button>
          <Button size="sm" className="gap-2" onClick={handleSimulate}>
            <Play className="w-4 h-4" />
            Simulate
          </Button>
        </div>
      </div>
    </motion.div>
  );
}