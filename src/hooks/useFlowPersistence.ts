import { useCallback, useEffect, useState } from "react";
import { Node, Edge } from "@xyflow/react";
import { supabase } from "@/integrations/supabase/client";
import { toast } from "sonner";
import { Json } from "@/integrations/supabase/types";

interface FlowContent {
  nodes: Node[];
  edges: Edge[];
}

export interface UnknownInputHandler {
  enabled: boolean;
  message: string;
  buttons: Array<{ id: string; label: string; targetNodeId?: string }>;
}

export function useFlowPersistence(flowId: string | undefined) {
  const [isLoading, setIsLoading] = useState(true);
  const [isSaving, setIsSaving] = useState(false);
  const [flowData, setFlowData] = useState<{ nodes: Node[]; edges: Edge[] } | null>(null);
  const [flowName, setFlowName] = useState<string>("");
  const [flowNotes, setFlowNotes] = useState<string>("");
  const [isActive, setIsActive] = useState<boolean>(false);
  const [unknownInputHandler, setUnknownInputHandler] = useState<UnknownInputHandler>({
    enabled: false,
    message: "",
    buttons: []
  });

  // Load flow from database
  const loadFlow = useCallback(async () => {
    if (!flowId) {
      setIsLoading(false);
      return;
    }

    try {
      setIsLoading(true);
      const { data, error } = await supabase
        .from("flows")
        .select("*")
        .eq("id", flowId)
        .single();

      if (error) {
        console.error("Error loading flow:", error);
        toast.error("Failed to load flow");
        return;
      }

      if (data) {
        const content = data.content as unknown as FlowContent | null;
        setFlowData({
          nodes: content?.nodes || [],
          edges: content?.edges || [],
        });
        setFlowName(data.name);
        setFlowNotes((data as any).notes || "");
        setIsActive(data.is_active);
        
        if ((data as any).unknown_input_handler) {
          const handler = (data as any).unknown_input_handler as UnknownInputHandler;
          if (handler.enabled !== undefined) {
            setUnknownInputHandler(handler);
          }
        }
      }
    } catch (err) {
      console.error("Error loading flow:", err);
      toast.error("Failed to load flow");
    } finally {
      setIsLoading(false);
    }
  }, [flowId]);

  // Save flow to database
  const saveFlow = useCallback(
    async (nodes: Node[], edges: Edge[]) => {
      if (!flowId) {
        toast.error("No flow ID provided");
        return false;
      }

      try {
        setIsSaving(true);
        
        const content: FlowContent = { nodes, edges };

        const { error } = await supabase
          .from("flows")
          .update({
            content: content as unknown as Json,
            updated_at: new Date().toISOString(),
          })
          .eq("id", flowId);

        if (error) {
          console.error("Error saving flow:", error);
          toast.error("Failed to save flow");
          return false;
        }

        return true;
      } catch (err) {
        console.error("Error saving flow:", err);
        toast.error("Failed to save flow");
        return false;
      } finally {
        setIsSaving(false);
      }
    },
    [flowId]
  );

  // Update flow name
  const updateFlowName = useCallback(async (newName: string) => {
    if (!flowId) return false;
    
    try {
      const { error } = await supabase
        .from("flows")
        .update({ name: newName, updated_at: new Date().toISOString() })
        .eq("id", flowId);
      
      if (error) throw error;
      setFlowName(newName);
      return true;
    } catch (err) {
      console.error("Error updating flow name:", err);
      toast.error("Failed to update flow name");
      return false;
    }
  }, [flowId]);

  // Update flow notes
  const updateFlowNotes = useCallback(async (newNotes: string) => {
    if (!flowId) return false;
    
    try {
      const { error } = await supabase
        .from("flows")
        .update({ notes: newNotes, updated_at: new Date().toISOString() })
        .eq("id", flowId);
      
      if (error) throw error;
      setFlowNotes(newNotes);
      return true;
    } catch (err) {
      console.error("Error updating flow notes:", err);
      toast.error("Failed to update flow notes");
      return false;
    }
  }, [flowId]);

  // Update unknown input handler
  const updateUnknownInputHandler = useCallback(async (handler: UnknownInputHandler) => {
    if (!flowId) return false;
    
    try {
      const { error } = await supabase
        .from("flows")
        .update({ 
          unknown_input_handler: handler as unknown as Json, 
          updated_at: new Date().toISOString() 
        })
        .eq("id", flowId);
      
      if (error) throw error;
      setUnknownInputHandler(handler);
      return true;
    } catch (err) {
      console.error("Error updating unknown input handler:", err);
      toast.error("Failed to update unknown input handler");
      return false;
    }
  }, [flowId]);

  useEffect(() => {
    loadFlow();
  }, [loadFlow]);

  return {
    isLoading,
    isSaving,
    flowData,
    flowName,
    flowNotes,
    isActive,
    unknownInputHandler,
    saveFlow,
    loadFlow,
    updateFlowName,
    updateFlowNotes,
    updateUnknownInputHandler,
  };
}
