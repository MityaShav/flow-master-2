import { memo, useState, useRef } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { X, Bold, Italic, Underline, Strikethrough, Code, Link, Plus, Trash2, Upload, Image as ImageIcon, Tag, Send, Clock, AlertTriangle, CheckSquare, Keyboard, MessageCircle, ExternalLink, Grid3X3 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import { Separator } from "@/components/ui/separator";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Badge } from "@/components/ui/badge";
import { EmojiPickerButton } from "@/components/ui/emoji-picker";
import { Switch } from "@/components/ui/switch";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { useFlowContext, NodeButton } from "./FlowContext";
import { Node } from "@xyflow/react";
import { supabase } from "@/integrations/supabase/client";
import { toast } from "sonner";
import { TagAutocomplete } from "./TagAutocomplete";

interface ChecklistItem {
  id: string;
  label: string;
  value: string;
  linkedTag: string;
}

interface NodeEditorPanelProps {
  node: Node | null;
  onClose: () => void;
}

export function NodeEditorPanel({ node: selectedNode, onClose }: NodeEditorPanelProps) {
  const { nodes, updateNode } = useFlowContext();
  const [isUploading, setIsUploading] = useState(false);
  const [buttonTagInputs, setButtonTagInputs] = useState<Record<string, { add: string; remove: string }>>({});
  const fileInputRef = useRef<HTMLInputElement>(null);
  
  if (!selectedNode) return null;

  // Get fresh node data from context
  const node = nodes.find((n) => n.id === selectedNode.id);
  if (!node) return null;

  const handleLabelChange = (label: string) => {
    updateNode(node.id, { label });
  };

  const handleContentChange = (content: string) => {
    updateNode(node.id, { content });
  };

  const handleAddButton = (buttonType: "keyboard" | "inline" = "inline") => {
    const currentButtons = (node.data.buttons as NodeButton[]) || [];
    // Find max row for this button type
    const sameTypeButtons = currentButtons.filter(b => (b.buttonType || "inline") === buttonType);
    const maxRow = sameTypeButtons.length > 0 ? Math.max(...sameTypeButtons.map(b => b.rowIndex || 0)) : 0;
    
    const newButton: NodeButton = {
      id: `btn-${Date.now()}`,
      label: "New Button",
      targetNodeId: undefined,
      addTags: [],
      removeTags: [],
      buttonType,
      url: "",
      rowIndex: maxRow, // Same row as last button of this type
    };
    updateNode(node.id, { buttons: [...currentButtons, newButton] });
  };

  const handleUpdateButton = (buttonId: string, updates: Partial<NodeButton>) => {
    const currentButtons = (node.data.buttons as NodeButton[]) || [];
    const updatedButtons = currentButtons.map((btn) =>
      btn.id === buttonId ? { ...btn, ...updates } : btn
    );
    updateNode(node.id, { buttons: updatedButtons });
  };

  const handleDeleteButton = (buttonId: string) => {
    const currentButtons = (node.data.buttons as NodeButton[]) || [];
    updateNode(node.id, { buttons: currentButtons.filter((btn) => btn.id !== buttonId) });
  };

  const handleAddTagToButton = (buttonId: string, tag: string, type: 'add' | 'remove') => {
    const currentButtons = (node.data.buttons as NodeButton[]) || [];
    const button = currentButtons.find(btn => btn.id === buttonId);
    if (!button) return;

    if (type === 'add') {
      const currentTags = button.addTags || [];
      if (!currentTags.includes(tag)) {
        handleUpdateButton(buttonId, { addTags: [...currentTags, tag] });
      }
    } else {
      const currentTags = button.removeTags || [];
      if (!currentTags.includes(tag)) {
        handleUpdateButton(buttonId, { removeTags: [...currentTags, tag] });
      }
    }
  };

  const handleRemoveTagFromButton = (buttonId: string, tag: string, type: 'add' | 'remove') => {
    const currentButtons = (node.data.buttons as NodeButton[]) || [];
    const button = currentButtons.find(btn => btn.id === buttonId);
    if (!button) return;

    if (type === 'add') {
      handleUpdateButton(buttonId, { addTags: (button.addTags || []).filter(t => t !== tag) });
    } else {
      handleUpdateButton(buttonId, { removeTags: (button.removeTags || []).filter(t => t !== tag) });
    }
  };

  const handleImageUpload = async (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (!file) return;

    // Validate file type
    if (!['image/jpeg', 'image/png'].includes(file.type)) {
      toast.error('Only JPEG and PNG images are allowed');
      return;
    }

    // Validate file size (max 5MB)
    if (file.size > 5 * 1024 * 1024) {
      toast.error('Image must be less than 5MB');
      return;
    }

    setIsUploading(true);

    try {
      const fileExt = file.name.split('.').pop();
      const fileName = `${node.id}-${Date.now()}.${fileExt}`;
      const filePath = `${fileName}`;

      const { error: uploadError } = await supabase.storage
        .from('message-images')
        .upload(filePath, file);

      if (uploadError) throw uploadError;

      const { data: { publicUrl } } = supabase.storage
        .from('message-images')
        .getPublicUrl(filePath);

      updateNode(node.id, { imageUrl: publicUrl });
      toast.success('Image uploaded successfully');
    } catch (error) {
      console.error('Error uploading image:', error);
      toast.error('Failed to upload image');
    } finally {
      setIsUploading(false);
      if (fileInputRef.current) {
        fileInputRef.current.value = '';
      }
    }
  };

  const handleRemoveImage = () => {
    updateNode(node.id, { imageUrl: '' });
  };

  const insertFormatting = (format: string) => {
    const content = (node.data.content as string) || "";
    let newContent = content;
    
    switch (format) {
      case "bold":
        newContent = content + "**text**";
        break;
      case "italic":
        newContent = content + "_text_";
        break;
      case "underline":
        newContent = content + "__text__";
        break;
      case "strikethrough":
        newContent = content + "~~text~~";
        break;
      case "code":
        newContent = content + "`code`";
        break;
      case "link":
        newContent = content + "[text](url)";
        break;
    }
    
    handleContentChange(newContent);
  };

  // Get available nodes to link buttons to - only those connected via edges from this node
  const { edges } = useFlowContext();
  
  // Find nodes that are connected FROM this node via edges
  const connectedNodeIds = edges
    .filter(e => e.source === node.id)
    .map(e => e.target);
  
  const availableNodes = nodes.filter((n) => connectedNodeIds.includes(n.id));

  const renderNodeEditor = () => {
    switch (node.type) {
      case "message":
        const messageMode = (node.data.messageMode as string) || "send";
        const isInputMode = messageMode === "input";
        const inputTimeout = (node.data.inputTimeout as number) || 0;
        const inputTimeoutUnit = (node.data.inputTimeoutUnit as string) || "minutes";
        const fallbackNodeId = (node.data.fallbackNodeId as string) || "";
        
        return (
          <div className="space-y-4">
            {/* Message Mode Toggle */}
            <div className="p-3 bg-secondary/30 rounded-lg space-y-3">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                  {isInputMode ? (
                    <Clock className="w-4 h-4 text-warning" />
                  ) : (
                    <Send className="w-4 h-4 text-success" />
                  )}
                  <Label className="text-sm font-medium">
                    {isInputMode ? "Input Mode (Await)" : "Send Mode"}
                  </Label>
                </div>
                <Switch
                  checked={isInputMode}
                  onCheckedChange={(checked) => updateNode(node.id, { messageMode: checked ? "input" : "send" })}
                />
              </div>
              <p className="text-xs text-muted-foreground">
                {isInputMode 
                  ? "⏳ Message will WAIT for user input before continuing the flow"
                  : "➡️ Message will auto-continue to the next node immediately"
                }
              </p>
            </div>

            {/* Timeout Settings for Input Mode */}
            {isInputMode && (
              <div className="p-3 bg-warning/10 border border-warning/30 rounded-lg space-y-3">
                <div className="flex items-center gap-2">
                  <AlertTriangle className="w-4 h-4 text-warning" />
                  <Label className="text-sm font-medium text-warning">Fallback Settings</Label>
                </div>
                
                <div className="grid grid-cols-2 gap-2">
                  <div className="space-y-1">
                    <Label className="text-xs">Timeout (0 = no timeout)</Label>
                    <Input
                      type="number"
                      min={0}
                      value={inputTimeout}
                      onChange={(e) => updateNode(node.id, { inputTimeout: parseInt(e.target.value) || 0 })}
                      placeholder="0"
                    />
                  </div>
                  <div className="space-y-1">
                    <Label className="text-xs">Unit</Label>
                    <Select
                      value={inputTimeoutUnit}
                      onValueChange={(value) => updateNode(node.id, { inputTimeoutUnit: value })}
                    >
                      <SelectTrigger>
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="seconds">Seconds</SelectItem>
                        <SelectItem value="minutes">Minutes</SelectItem>
                        <SelectItem value="hours">Hours</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>
                </div>
                
                {inputTimeout > 0 && (
                  <div className="space-y-1">
                    <Label className="text-xs">Fallback Node (on timeout)</Label>
                    <Select
                      value={fallbackNodeId || "none"}
                      onValueChange={(value) => updateNode(node.id, { fallbackNodeId: value === "none" ? "" : value })}
                    >
                      <SelectTrigger>
                        <SelectValue placeholder="Select fallback..." />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="none">End flow (no response)</SelectItem>
                        {nodes.filter(n => n.id !== node.id).map((n) => (
                          <SelectItem key={n.id} value={n.id}>
                            {(n.data.label as string) || n.type}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                    <p className="text-[10px] text-muted-foreground">
                      If user doesn't respond within {inputTimeout} {inputTimeoutUnit}, go to this node
                    </p>
                  </div>
                )}
              </div>
            )}

            <Separator />
            
            <div className="space-y-2">
              <Label>Block Title</Label>
              <Input
                value={(node.data.label as string) || ""}
                onChange={(e) => handleLabelChange(e.target.value)}
                placeholder="Enter block title..."
              />
            </div>

            {/* Image Upload Section */}
            <div className="space-y-2">
              <Label className="flex items-center gap-2">
                <ImageIcon className="w-4 h-4" />
                Image (optional)
              </Label>
              
              {(node.data.imageUrl as string) ? (
                <div className="relative">
                  <img 
                    src={node.data.imageUrl as string} 
                    alt="Message image" 
                    className="w-full h-32 object-cover rounded-md border border-border"
                  />
                  <Button
                    variant="destructive"
                    size="icon"
                    className="absolute top-2 right-2 h-6 w-6"
                    onClick={handleRemoveImage}
                  >
                    <X className="w-3 h-3" />
                  </Button>
                </div>
              ) : (
                <div className="relative">
                  <input
                    ref={fileInputRef}
                    type="file"
                    accept="image/jpeg,image/png"
                    onChange={handleImageUpload}
                    className="hidden"
                    id="image-upload"
                  />
                  <Button
                    variant="outline"
                    className="w-full h-20 flex flex-col items-center justify-center gap-2"
                    onClick={() => fileInputRef.current?.click()}
                    disabled={isUploading}
                  >
                    {isUploading ? (
                      <span className="text-sm">Uploading...</span>
                    ) : (
                      <>
                        <Upload className="w-5 h-5" />
                        <span className="text-xs text-muted-foreground">Upload PNG or JPEG</span>
                      </>
                    )}
                  </Button>
                </div>
              )}
            </div>

            <div className="space-y-2">
              <Label>Message Content</Label>
              <div className="flex items-center gap-1 mb-2 p-1 border border-border rounded-md bg-secondary/30">
                <Button
                  variant="ghost"
                  size="icon"
                  className="h-7 w-7"
                  onClick={() => insertFormatting("bold")}
                  title="Bold"
                >
                  <Bold className="w-3.5 h-3.5" />
                </Button>
                <Button
                  variant="ghost"
                  size="icon"
                  className="h-7 w-7"
                  onClick={() => insertFormatting("italic")}
                  title="Italic"
                >
                  <Italic className="w-3.5 h-3.5" />
                </Button>
                <Button
                  variant="ghost"
                  size="icon"
                  className="h-7 w-7"
                  onClick={() => insertFormatting("underline")}
                  title="Underline"
                >
                  <Underline className="w-3.5 h-3.5" />
                </Button>
                <Button
                  variant="ghost"
                  size="icon"
                  className="h-7 w-7"
                  onClick={() => insertFormatting("strikethrough")}
                  title="Strikethrough"
                >
                  <Strikethrough className="w-3.5 h-3.5" />
                </Button>
                <Button
                  variant="ghost"
                  size="icon"
                  className="h-7 w-7"
                  onClick={() => insertFormatting("code")}
                  title="Code"
                >
                  <Code className="w-3.5 h-3.5" />
                </Button>
                <Button
                  variant="ghost"
                  size="icon"
                  className="h-7 w-7"
                  onClick={() => insertFormatting("link")}
                  title="Link"
                >
                  <Link className="w-3.5 h-3.5" />
                </Button>
                <EmojiPickerButton
                  onEmojiSelect={(emoji) => handleContentChange((node.data.content as string || "") + emoji)}
                />
              </div>
              <Textarea
                value={(node.data.content as string) || ""}
                onChange={(e) => handleContentChange(e.target.value)}
                placeholder="Enter your message..."
                rows={5}
                className="font-mono text-sm"
              />
              <span className="text-xs text-muted-foreground">
                {((node.data.content as string) || "").length} / 4000
              </span>
            </div>

            <Separator />

            {/* Button Sections with Tabs */}
            <div className="space-y-3">
              <Tabs defaultValue="inline" className="w-full">
                <div className="flex items-center justify-between mb-2">
                  <Label>Buttons</Label>
                  <TabsList className="h-8">
                    <TabsTrigger value="inline" className="text-xs gap-1 px-2">
                      <MessageCircle className="w-3 h-3" />
                      Inline
                    </TabsTrigger>
                    <TabsTrigger value="keyboard" className="text-xs gap-1 px-2">
                      <Keyboard className="w-3 h-3" />
                      Keyboard
                    </TabsTrigger>
                  </TabsList>
                </div>

                <TabsContent value="inline" className="mt-2 space-y-3">
                  <div className="p-2 bg-primary/10 border border-primary/20 rounded-md">
                    <p className="text-[10px] text-primary">
                      <MessageCircle className="w-3 h-3 inline mr-1" />
                      <strong>Inline buttons</strong> appear directly under this message and disappear after being clicked.
                    </p>
                  </div>
                  
                  <Button 
                    variant="outline" 
                    size="sm" 
                    onClick={() => handleAddButton("inline")} 
                    className="w-full gap-1"
                  >
                    <Plus className="w-3 h-3" />
                    Add Inline Button
                  </Button>
                  
                  {renderButtonList("inline")}
                </TabsContent>

                <TabsContent value="keyboard" className="mt-2 space-y-3">
                  <div className="p-2 bg-warning/10 border border-warning/20 rounded-md">
                    <p className="text-[10px] text-warning">
                      <Keyboard className="w-3 h-3 inline mr-1" />
                      <strong>Keyboard buttons</strong> appear at the bottom of the screen and persist across messages until replaced.
                    </p>
                  </div>
                  
                  <Button 
                    variant="outline" 
                    size="sm" 
                    onClick={() => handleAddButton("keyboard")} 
                    className="w-full gap-1"
                  >
                    <Plus className="w-3 h-3" />
                    Add Keyboard Button
                  </Button>
                  
                  {renderButtonList("keyboard")}
                  
                  {/* Keyboard Layout Preview */}
                  {((node.data.buttons as NodeButton[]) || []).filter(b => (b.buttonType || "inline") === "keyboard").length > 0 && (
                    <div className="p-3 bg-secondary/30 rounded-lg space-y-2">
                      <div className="flex items-center gap-2">
                        <Grid3X3 className="w-3 h-3 text-muted-foreground" />
                        <Label className="text-xs text-muted-foreground">Keyboard Preview</Label>
                      </div>
                      <div className="bg-background/50 rounded-md p-2 space-y-1">
                        {renderKeyboardPreview()}
                      </div>
                    </div>
                  )}
                </TabsContent>
              </Tabs>
            </div>
          </div>
        );

      // Helper function to render button list
      function renderButtonList(buttonType: "inline" | "keyboard") {
        const buttons = ((node.data.buttons as NodeButton[]) || [])
          .filter(b => (b.buttonType || "inline") === buttonType);
        
        if (buttons.length === 0) {
          return (
            <p className="text-xs text-muted-foreground text-center py-2">
              No {buttonType} buttons yet
            </p>
          );
        }

        return (
          <div className="space-y-3">
            {buttons.map((button, idx) => (
              <div key={button.id} className="p-3 bg-secondary/30 rounded-md space-y-2">
                <div className="flex items-center gap-2">
                  <span className="text-xs text-muted-foreground w-4">{idx + 1}</span>
                  <Input
                    value={button.label}
                    onChange={(e) => handleUpdateButton(button.id, { label: e.target.value })}
                    placeholder="Button text"
                    className="flex-1 h-8"
                  />
                  <Button
                    variant="ghost"
                    size="icon"
                    className="h-8 w-8 text-destructive hover:text-destructive"
                    onClick={() => handleDeleteButton(button.id)}
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </Button>
                </div>
                
                {/* Row selector for keyboard buttons */}
                {buttonType === "keyboard" && (
                  <div className="flex items-center gap-2">
                    <Label className="text-[10px] text-muted-foreground">Row:</Label>
                    <Select
                      value={String(button.rowIndex || 0)}
                      onValueChange={(value) => handleUpdateButton(button.id, { rowIndex: parseInt(value) })}
                    >
                      <SelectTrigger className="h-7 w-20 text-xs">
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        {[0, 1, 2, 3].map(row => (
                          <SelectItem key={row} value={String(row)}>Row {row + 1}</SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>
                )}
                
                {/* Action Type: Navigate or URL */}
                <div className="space-y-2">
                  <div className="flex items-center gap-2">
                    <Label className="text-[10px] text-muted-foreground">Action:</Label>
                    <Select
                      value={button.url ? "url" : "navigate"}
                      onValueChange={(value) => {
                        if (value === "url") {
                          handleUpdateButton(button.id, { targetNodeId: undefined, url: "https://" });
                        } else {
                          handleUpdateButton(button.id, { url: "" });
                        }
                      }}
                    >
                      <SelectTrigger className="h-7 w-28 text-xs">
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="navigate">Navigate</SelectItem>
                        <SelectItem value="url">Open URL</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>
                  
                  {button.url ? (
                    <div className="flex items-center gap-1">
                      <ExternalLink className="w-3 h-3 text-muted-foreground" />
                      <Input
                        value={button.url}
                        onChange={(e) => handleUpdateButton(button.id, { url: e.target.value })}
                        placeholder="https://example.com"
                        className="h-7 text-xs flex-1"
                      />
                    </div>
                  ) : (
                    <Select
                      value={button.targetNodeId || "none"}
                      onValueChange={(value) =>
                        handleUpdateButton(button.id, { targetNodeId: value === "none" ? undefined : value })
                      }
                    >
                      <SelectTrigger className="h-7 text-xs">
                        <SelectValue placeholder="Link to..." />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="none">No link</SelectItem>
                        {availableNodes.map((n) => (
                          <SelectItem key={n.id} value={n.id}>
                            {(n.data.label as string) || n.type}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  )}
                </div>
                
                {/* Tags section */}
                <div className="space-y-2 pt-2 border-t border-border/50">
                  <div className="flex items-center gap-2">
                    <Tag className="w-3 h-3 text-muted-foreground" />
                    <span className="text-xs text-muted-foreground">Add tags on click:</span>
                  </div>
                  <div className="flex flex-wrap gap-1">
                    {(button.addTags || []).map(tag => (
                      <Badge 
                        key={tag} 
                        variant="secondary" 
                        className="text-xs cursor-pointer bg-success/20 text-success hover:bg-success/30"
                        onClick={() => handleRemoveTagFromButton(button.id, tag, 'add')}
                      >
                        +{tag} ×
                      </Badge>
                    ))}
                    <div className="flex items-center gap-1">
                      <Input
                        value={buttonTagInputs[button.id]?.add || ''}
                        onChange={(e) => setButtonTagInputs(prev => ({
                          ...prev,
                          [button.id]: { ...prev[button.id], add: e.target.value, remove: prev[button.id]?.remove || '' }
                        }))}
                        placeholder="tag"
                        className="h-6 w-20 text-xs"
                        onKeyDown={(e) => {
                          if (e.key === 'Enter') {
                            const tagValue = buttonTagInputs[button.id]?.add?.trim();
                            if (tagValue) {
                              handleAddTagToButton(button.id, tagValue, 'add');
                              setButtonTagInputs(prev => ({
                                ...prev,
                                [button.id]: { ...prev[button.id], add: '' }
                              }));
                            }
                          }
                        }}
                      />
                      <Button
                        variant="ghost"
                        size="icon"
                        className="h-6 w-6"
                        onClick={() => {
                          const tagValue = buttonTagInputs[button.id]?.add?.trim();
                          if (tagValue) {
                            handleAddTagToButton(button.id, tagValue, 'add');
                            setButtonTagInputs(prev => ({
                              ...prev,
                              [button.id]: { ...prev[button.id], add: '' }
                            }));
                          }
                        }}
                      >
                        <Plus className="w-3 h-3" />
                      </Button>
                    </div>
                  </div>
                  
                  <div className="flex items-center gap-2">
                    <Tag className="w-3 h-3 text-muted-foreground" />
                    <span className="text-xs text-muted-foreground">Remove tags on click:</span>
                  </div>
                  <div className="flex flex-wrap gap-1">
                    {(button.removeTags || []).map(tag => (
                      <Badge 
                        key={tag} 
                        variant="secondary" 
                        className="text-xs cursor-pointer bg-destructive/20 text-destructive hover:bg-destructive/30"
                        onClick={() => handleRemoveTagFromButton(button.id, tag, 'remove')}
                      >
                        -{tag} ×
                      </Badge>
                    ))}
                    <div className="flex items-center gap-1">
                      <Input
                        placeholder="tag"
                        className="h-6 w-20 text-xs"
                        onKeyDown={(e) => {
                          const input = e.target as HTMLInputElement;
                          if (e.key === 'Enter' && input.value.trim()) {
                            handleAddTagToButton(button.id, input.value.trim(), 'remove');
                            input.value = '';
                          }
                        }}
                      />
                    </div>
                  </div>
                </div>
              </div>
            ))}
          </div>
        );
      }

      // Helper function to render keyboard preview
      function renderKeyboardPreview() {
        const keyboardButtons = ((node.data.buttons as NodeButton[]) || [])
          .filter(b => (b.buttonType || "inline") === "keyboard");
        
        // Group by row
        const rows: Record<number, NodeButton[]> = {};
        keyboardButtons.forEach(btn => {
          const row = btn.rowIndex || 0;
          if (!rows[row]) rows[row] = [];
          rows[row].push(btn);
        });
        
        return Object.entries(rows)
          .sort(([a], [b]) => parseInt(a) - parseInt(b))
          .map(([rowIdx, btns]) => (
            <div key={rowIdx} className="flex gap-1 justify-center">
              {btns.map(btn => (
                <span 
                  key={btn.id} 
                  className="px-2 py-1 text-[10px] bg-primary/20 text-primary rounded border border-primary/30 truncate max-w-[80px]"
                >
                  {btn.label}
                </span>
              ))}
            </div>
          ));
      }

      case "condition":
        const conditionType = (node.data.conditionType as string) || "has_tag";
        const showVariableName = ["variable_equals", "variable_exists", "variable_not_exists", "variable_gt", "variable_gte", "variable_lt", "variable_lte"].includes(conditionType);
        const showConditionValue = ["has_tag", "variable_equals", "variable_gt", "variable_gte", "variable_lt", "variable_lte"].includes(conditionType);
        const isNumericComparison = ["variable_gt", "variable_gte", "variable_lt", "variable_lte"].includes(conditionType);
        
        const getConditionValueLabel = () => {
          if (conditionType === "has_tag") return "Tag Name";
          if (isNumericComparison) return "Numeric Value";
          return "Value to Compare";
        };
        
        return (
          <div className="space-y-4">
            <div className="space-y-2">
              <Label>Block Title</Label>
              <Input
                value={(node.data.label as string) || ""}
                onChange={(e) => handleLabelChange(e.target.value)}
                placeholder="Enter block title..."
              />
            </div>
            <div className="space-y-2">
              <Label>Condition Type</Label>
              <Select
                value={conditionType}
                onValueChange={(value) => updateNode(node.id, { conditionType: value })}
              >
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="has_tag">Has Tag</SelectItem>
                  <SelectItem value="variable_equals">Variable Equals Value</SelectItem>
                  <SelectItem value="variable_exists">Variable Exists</SelectItem>
                  <SelectItem value="variable_not_exists">Variable Not Exists</SelectItem>
                  <SelectItem value="variable_gt">Greater Than (&gt;)</SelectItem>
                  <SelectItem value="variable_gte">Greater Than or Equal (&gt;=)</SelectItem>
                  <SelectItem value="variable_lt">Less Than (&lt;)</SelectItem>
                  <SelectItem value="variable_lte">Less Than or Equal (&lt;=)</SelectItem>
                </SelectContent>
              </Select>
            </div>
            {showVariableName && (
              <div className="space-y-2">
                <Label>Variable Name</Label>
                <Input
                  value={(node.data.variableName as string) || ""}
                  onChange={(e) => updateNode(node.id, { variableName: e.target.value })}
                  placeholder="variable_name"
                  className="font-mono"
                />
              </div>
            )}
            {showConditionValue && (
              <div className="space-y-2">
                <Label>{getConditionValueLabel()}</Label>
                <Input
                  type={isNumericComparison ? "number" : "text"}
                  value={(node.data.conditionValue as string) || ""}
                  onChange={(e) => updateNode(node.id, { conditionValue: e.target.value })}
                  placeholder={conditionType === "has_tag" ? "tag_name" : isNumericComparison ? "0" : "value"}
                  className="font-mono"
                />
                {isNumericComparison && (
                  <p className="text-xs text-muted-foreground">
                    Compares as numbers. Non-numeric variables are treated as 0.
                  </p>
                )}
              </div>
            )}
            {(conditionType === "variable_exists" || conditionType === "variable_not_exists") && (
              <div className="p-3 bg-secondary/30 rounded-lg">
                <p className="text-xs text-muted-foreground">
                  Checks if the variable is initialized (not null/undefined).
                </p>
              </div>
            )}
            <div className="p-3 bg-secondary/30 rounded-lg">
              <p className="text-xs text-muted-foreground">
                <span className="text-success">TRUE</span> output → condition matches<br/>
                <span className="text-destructive">FALSE</span> output → condition doesn't match
              </p>
            </div>
          </div>
        );

      case "action":
        const actionType = (node.data.actionType as string) || "set_variable";
        return (
          <div className="space-y-4">
            <div className="space-y-2">
              <Label>Block Title</Label>
              <Input
                value={(node.data.label as string) || ""}
                onChange={(e) => handleLabelChange(e.target.value)}
                placeholder="Enter block title..."
              />
            </div>
            <div className="space-y-2">
              <Label>Action Type</Label>
              <Select
                value={actionType}
                onValueChange={(value) => updateNode(node.id, { actionType: value })}
              >
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="set_variable">Set Variable</SelectItem>
                  <SelectItem value="increment_variable">Increment Variable</SelectItem>
                  <SelectItem value="add_tag">Add Tag</SelectItem>
                  <SelectItem value="remove_tag">Remove Tag</SelectItem>
                </SelectContent>
              </Select>
            </div>
            
            {(actionType === "set_variable" || actionType === "increment_variable") && (
              <>
                <div className="space-y-2">
                  <Label>Variable Name</Label>
                  <Input
                    value={(node.data.variableName as string) || ""}
                    onChange={(e) => updateNode(node.id, { variableName: e.target.value })}
                    placeholder="variable_name"
                    className="font-mono"
                  />
                </div>
                {actionType === "set_variable" && (
                  <div className="space-y-2">
                    <Label>Value</Label>
                    <Input
                      value={(node.data.variableValue as string) || ""}
                      onChange={(e) => updateNode(node.id, { variableValue: e.target.value })}
                      placeholder="value"
                    />
                  </div>
                )}
                {actionType === "increment_variable" && (
                  <div className="space-y-2">
                    <Label>Increment By</Label>
                    <Input
                      type="number"
                      value={(node.data.incrementBy as number) || 1}
                      onChange={(e) => updateNode(node.id, { incrementBy: parseInt(e.target.value) || 1 })}
                    />
                  </div>
                )}
              </>
            )}
            
            {(actionType === "add_tag" || actionType === "remove_tag") && (
              <div className="space-y-2">
                <Label>Tag Name</Label>
                <Input
                  value={(node.data.tagName as string) || ""}
                  onChange={(e) => updateNode(node.id, { tagName: e.target.value })}
                  placeholder="tag_name"
                  className="font-mono"
                />
              </div>
            )}
          </div>
        );

      case "delay":
        return (
          <div className="space-y-4">
            <div className="space-y-2">
              <Label>Block Title</Label>
              <Input
                value={(node.data.label as string) || ""}
                onChange={(e) => handleLabelChange(e.target.value)}
                placeholder="Enter block title..."
              />
            </div>
            <div className="grid grid-cols-2 gap-2">
              <div className="space-y-2">
                <Label>Duration</Label>
                <Input
                  type="number"
                  min={1}
                  value={(node.data.duration as number) || 1}
                  onChange={(e) => updateNode(node.id, { duration: parseInt(e.target.value) || 1 })}
                />
              </div>
              <div className="space-y-2">
                <Label>Unit</Label>
                <Select
                  value={(node.data.unit as string) || "seconds"}
                  onValueChange={(value) => updateNode(node.id, { unit: value })}
                >
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="seconds">Seconds</SelectItem>
                    <SelectItem value="minutes">Minutes</SelectItem>
                    <SelectItem value="hours">Hours</SelectItem>
                    <SelectItem value="days">Days</SelectItem>
                  </SelectContent>
                </Select>
              </div>
            </div>
          </div>
        );


      case "webhook":
        return (
          <div className="space-y-4">
            <div className="space-y-2">
              <Label>Block Title</Label>
              <Input
                value={(node.data.label as string) || ""}
                onChange={(e) => handleLabelChange(e.target.value)}
                placeholder="Enter block title..."
              />
            </div>
            <div className="space-y-2">
              <Label>Webhook URL</Label>
              <Input
                value={(node.data.url as string) || ""}
                onChange={(e) => updateNode(node.id, { url: e.target.value })}
                placeholder="https://your-api.com/endpoint"
              />
            </div>
            <div className="p-3 bg-secondary/30 rounded-lg">
              <p className="text-xs text-muted-foreground">
                Sends a POST request to the specified URL with collected user data.
              </p>
            </div>
            <div className="space-y-2">
              <Label>Request Body (JSON)</Label>
              <Textarea
                value={(node.data.body as string) || ""}
                onChange={(e) => updateNode(node.id, { body: e.target.value })}
                placeholder='{"user_id": "{{user_id}}", "data": "{{variable}}"}'
                rows={4}
                className="font-mono text-sm"
              />
            </div>
          </div>
        );

      case "start":
        return (
          <div className="space-y-4">
            <div className="space-y-2">
              <Label>Trigger Type</Label>
              <Select
                value={(node.data.trigger as string) || "command"}
                onValueChange={(value) => updateNode(node.id, { trigger: value })}
              >
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="command">/start Command</SelectItem>
                  <SelectItem value="keyword">Keyword Match</SelectItem>
                  <SelectItem value="any">Any Message</SelectItem>
                </SelectContent>
              </Select>
            </div>
          </div>
        );

      case "checklist":
        const checklistItems = (node.data.checklistItems as ChecklistItem[]) || [];
        const draftVariable = (node.data.draftVariable as string) || "selection_draft";
        const doneButtonLabel = (node.data.doneButtonLabel as string) || "Done";
        const selectedIcon = (node.data.selectedIcon as string) || "☑";
        const unselectedIcon = (node.data.unselectedIcon as string) || "☐";
        const initFromTags = (node.data.initFromTags as boolean) !== false;
        const doneTargetNodeId = (node.data.doneTargetNodeId as string) || "";

        const handleAddChecklistItem = () => {
          const newItem: ChecklistItem = {
            id: `item-${Date.now()}`,
            label: "New Item",
            value: `item_${checklistItems.length + 1}`,
            linkedTag: `interest_${checklistItems.length + 1}`,
          };
          updateNode(node.id, { checklistItems: [...checklistItems, newItem] });
        };

        const handleUpdateChecklistItem = (itemId: string, updates: Partial<ChecklistItem>) => {
          const updatedItems = checklistItems.map((item) =>
            item.id === itemId ? { ...item, ...updates } : item
          );
          updateNode(node.id, { checklistItems: updatedItems });
        };

        const handleDeleteChecklistItem = (itemId: string) => {
          updateNode(node.id, { checklistItems: checklistItems.filter((item) => item.id !== itemId) });
        };

        return (
          <div className="space-y-4">
            <div className="p-3 bg-[hsl(280_85%_60%)]/10 border border-[hsl(280_85%_60%)]/30 rounded-lg">
              <div className="flex items-center gap-2 mb-2">
                <CheckSquare className="w-4 h-4 text-[hsl(280_85%_60%)]" />
                <Label className="text-sm font-medium">Interactive Checklist</Label>
              </div>
              <p className="text-xs text-muted-foreground">
                Users can toggle checkboxes without new messages. Changes are saved when "Done" is pressed.
              </p>
            </div>

            <div className="space-y-2">
              <Label>Block Title</Label>
              <Input
                value={(node.data.label as string) || ""}
                onChange={(e) => handleLabelChange(e.target.value)}
                placeholder="Enter block title..."
              />
            </div>

            <div className="space-y-2">
              <Label>Message Content</Label>
              <Textarea
                value={(node.data.content as string) || ""}
                onChange={(e) => handleContentChange(e.target.value)}
                placeholder="Select your interests:"
                rows={2}
              />
            </div>

            <Separator />

            <div className="space-y-2">
              <div className="flex items-center justify-between">
                <Label>Checkbox Items</Label>
                <Button variant="outline" size="sm" onClick={handleAddChecklistItem} className="gap-1">
                  <Plus className="w-3 h-3" />
                  Add Item
                </Button>
              </div>

              <div className="space-y-3 max-h-[300px] overflow-y-auto">
                {checklistItems.map((item, index) => (
                  <div key={item.id} className="p-3 bg-secondary/30 rounded-md space-y-2">
                    <div className="flex items-center gap-2">
                      <span className="text-sm text-muted-foreground w-5">{index + 1}.</span>
                      <Input
                        value={item.label}
                        onChange={(e) => handleUpdateChecklistItem(item.id, { label: e.target.value })}
                        placeholder="Display name"
                        className="flex-1 h-8"
                      />
                      <Button
                        variant="ghost"
                        size="icon"
                        className="h-8 w-8 text-destructive hover:text-destructive"
                        onClick={() => handleDeleteChecklistItem(item.id)}
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </Button>
                    </div>
                    <div className="grid grid-cols-2 gap-2 pl-7">
                      <div className="space-y-1">
                        <Label className="text-[10px] text-muted-foreground">Value</Label>
                        <Input
                          value={item.value}
                          onChange={(e) => handleUpdateChecklistItem(item.id, { value: e.target.value })}
                          placeholder="value"
                          className="h-7 text-xs font-mono"
                        />
                      </div>
                      <div className="space-y-1">
                        <Label className="text-[10px] text-muted-foreground">Linked Tag</Label>
                        <TagAutocomplete
                          value={item.linkedTag}
                          onChange={(newTag) => handleUpdateChecklistItem(item.id, { linkedTag: newTag })}
                          placeholder="Select or create tag..."
                        />
                      </div>
                    </div>
                  </div>
                ))}
                {checklistItems.length === 0 && (
                  <p className="text-xs text-muted-foreground text-center py-4">
                    No items yet. Click "Add Item" to create checkbox options.
                  </p>
                )}
              </div>
            </div>

            <Separator />

            <div className="space-y-3">
              <Label className="text-sm">Display Settings</Label>
              <div className="grid grid-cols-2 gap-2">
                <div className="space-y-1">
                  <Label className="text-xs text-muted-foreground">Selected Icon</Label>
                  <Input
                    value={selectedIcon}
                    onChange={(e) => updateNode(node.id, { selectedIcon: e.target.value })}
                    placeholder="☑"
                    className="h-8"
                  />
                </div>
                <div className="space-y-1">
                  <Label className="text-xs text-muted-foreground">Unselected Icon</Label>
                  <Input
                    value={unselectedIcon}
                    onChange={(e) => updateNode(node.id, { unselectedIcon: e.target.value })}
                    placeholder="☐"
                    className="h-8"
                  />
                </div>
              </div>
            </div>

            <Separator />

            <div className="space-y-3">
              <Label className="text-sm">State Management</Label>
              
              <div className="flex items-center justify-between p-3 bg-secondary/30 rounded-lg">
                <div>
                  <p className="text-xs font-medium">Initialize from Tags</p>
                  <p className="text-[10px] text-muted-foreground">
                    Pre-select items based on user's existing tags
                  </p>
                </div>
                <Switch
                  checked={initFromTags}
                  onCheckedChange={(checked) => updateNode(node.id, { initFromTags: checked })}
                />
              </div>

              <div className="space-y-1">
                <Label className="text-xs text-muted-foreground">Draft Variable</Label>
                <Input
                  value={draftVariable}
                  onChange={(e) => updateNode(node.id, { draftVariable: e.target.value })}
                  placeholder="selection_draft"
                  className="h-8 font-mono text-xs"
                />
                <p className="text-[10px] text-muted-foreground">
                  Temp variable to store selections before saving
                </p>
              </div>
            </div>

            <Separator />

            <div className="space-y-3">
              <Label className="text-sm">"Done" Button</Label>
              
              <div className="space-y-1">
                <Label className="text-xs text-muted-foreground">Button Label</Label>
                <Input
                  value={doneButtonLabel}
                  onChange={(e) => updateNode(node.id, { doneButtonLabel: e.target.value })}
                  placeholder="Done"
                  className="h-8"
                />
              </div>

              <div className="space-y-1">
                <Label className="text-xs text-muted-foreground">Navigate to (after Done)</Label>
                <Select
                  value={doneTargetNodeId || "none"}
                  onValueChange={(value) => updateNode(node.id, { doneTargetNodeId: value === "none" ? "" : value })}
                >
                  <SelectTrigger className="h-8">
                    <SelectValue placeholder="Select next node..." />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="none">End flow</SelectItem>
                    {nodes.filter(n => n.id !== node.id && n.type !== 'start').map((n) => (
                      <SelectItem key={n.id} value={n.id}>
                        {(n.data.label as string) || n.type}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
                <p className="text-[10px] text-muted-foreground">
                  When user clicks "Done", tags are synced and flow continues here
                </p>
              </div>
            </div>
          </div>
        );

      default:
        return (
          <div className="text-muted-foreground text-sm">
            No configuration available for this node type.
          </div>
        );
    }
  };

  return (
    <AnimatePresence>
      <motion.div
        initial={{ x: 300, opacity: 0 }}
        animate={{ x: 0, opacity: 1 }}
        exit={{ x: 300, opacity: 0 }}
        transition={{ type: "spring", stiffness: 300, damping: 30 }}
        className="absolute right-0 top-0 h-full w-[360px] bg-background border-l border-border shadow-xl z-20 flex flex-col"
      >
        {/* Header */}
        <div className="px-4 py-3 border-b border-border flex items-center justify-between">
          <div>
            <h3 className="font-semibold text-foreground">{(node.data.label as string) || node.type}</h3>
            <span className="text-xs text-muted-foreground">ID: {node.id}</span>
          </div>
          <Button variant="ghost" size="icon" onClick={onClose}>
            <X className="w-4 h-4" />
          </Button>
        </div>

        {/* Content */}
        <div className="flex-1 overflow-y-auto p-4">{renderNodeEditor()}</div>

        {/* Footer */}
        <div className="px-4 py-3 border-t border-border flex gap-2">
          <Button variant="outline" onClick={onClose} className="flex-1">
            Cancel
          </Button>
          <Button onClick={onClose} className="flex-1">
            Save & Close
          </Button>
        </div>
      </motion.div>
    </AnimatePresence>
  );
}