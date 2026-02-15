import { createContext, useContext, useState, useCallback, ReactNode, useEffect, useRef } from "react";
import { Node, Edge, useReactFlow } from "@xyflow/react";
import { useFlowPersistence, UnknownInputHandler } from "@/hooks/useFlowPersistence";
import { sanitizeFlowEdges, sanitizeFlowNodes } from "./flowSanitizers";

export type NodeType = "start" | "message" | "condition" | "action" | "delay" | "webhook" | "checklist";

export interface NodeButton {
  id: string;
  label: string;
  targetNodeId?: string;
  addTags?: string[];
  removeTags?: string[];
  buttonType?: "keyboard" | "inline"; // New: button type
  url?: string; // New: external URL redirect
  rowIndex?: number; // New: which row the button appears in
}

interface FlowContextType {
  nodes: Node[];
  edges: Edge[];
  setNodes: React.Dispatch<React.SetStateAction<Node[]>>;
  setEdges: React.Dispatch<React.SetStateAction<Edge[]>>;
  addNode: (type: NodeType) => void;
  updateNode: (nodeId: string, data: Partial<Node["data"]>) => void;
  selectedNode: Node | null;
  setSelectedNode: (node: Node | null) => void;
  selectedEdge: Edge | null;
  setSelectedEdge: (edge: Edge | null) => void;
  deleteSelectedEdge: () => void;
  updateEdgeColor: (edgeId: string, color: string) => void;
  simulationOpen: boolean;
  setSimulationOpen: (open: boolean) => void;
  saveFlow: () => Promise<boolean>;
  isLoading: boolean;
  isSaving: boolean;
  flowName: string;
  flowNotes: string;
  isActive: boolean;
  unknownInputHandler: UnknownInputHandler;
  edgeColor: string;
  setEdgeColor: (color: string) => void;
  hasUnsavedChanges: boolean;
  updateFlowName: (name: string) => Promise<boolean>;
  updateFlowNotes: (notes: string) => Promise<boolean>;
  updateUnknownInputHandler: (handler: UnknownInputHandler) => Promise<boolean>;
  triggerAutoSave: () => void;
}

const FlowContext = createContext<FlowContextType | null>(null);

export function useFlowContext() {
  const context = useContext(FlowContext);
  if (!context) {
    throw new Error("useFlowContext must be used within a FlowProvider");
  }
  return context;
}

const defaultNodes: Node[] = [
  {
    id: "1",
    type: "start",
    position: { x: 250, y: 50 },
    data: { label: "Start" },
  },
];

const defaultEdges: Edge[] = [];

interface FlowProviderProps {
  children: ReactNode;
  flowId?: string;
}

export function FlowProvider({ children, flowId }: FlowProviderProps) {
  const [nodes, setNodes] = useState<Node[]>(defaultNodes);
  const [edges, setEdges] = useState<Edge[]>(defaultEdges);
  const [simulationOpen, setSimulationOpen] = useState(false);
  const [selectedNode, setSelectedNode] = useState<Node | null>(null);
  const [selectedEdge, setSelectedEdge] = useState<Edge | null>(null);
  const [edgeColor, setEdgeColor] = useState<string>("hsl(187 85% 53%)");
  const [hasUnsavedChanges, setHasUnsavedChanges] = useState(false);
  const autoSaveTimeoutRef = useRef<NodeJS.Timeout | null>(null);
  const isInitialLoadRef = useRef(true);
  const nodesRef = useRef<Node[]>(defaultNodes);
  const edgesRef = useRef<Edge[]>(defaultEdges);
  
  // Try to get ReactFlow instance (may be null during initial render)
  let reactFlowInstance: ReturnType<typeof useReactFlow> | null = null;
  try {
    reactFlowInstance = useReactFlow();
  } catch {
    // ReactFlow not ready yet
  }

  const { 
    isLoading, 
    isSaving, 
    flowData, 
    flowName, 
    flowNotes,
    isActive,
    unknownInputHandler,
    saveFlow: persistFlow,
    updateFlowName,
    updateFlowNotes,
    updateUnknownInputHandler,
  } = useFlowPersistence(flowId);
  
  // Keep refs in sync with state
  useEffect(() => {
    nodesRef.current = nodes;
  }, [nodes]);
  
  useEffect(() => {
    edgesRef.current = edges;
  }, [edges]);
  
  // Auto-save function - debounced
  const triggerAutoSave = useCallback(() => {
    // Skip if no flowId or during initial load
    if (!flowId || isInitialLoadRef.current) {
      return;
    }
    
    setHasUnsavedChanges(true);
    
    // Clear existing timeout
    if (autoSaveTimeoutRef.current) {
      clearTimeout(autoSaveTimeoutRef.current);
    }
    
    // Debounced auto-save after 1 second of inactivity
    autoSaveTimeoutRef.current = setTimeout(async () => {
      // Use refs to get the latest values
      const success = await persistFlow(
        sanitizeFlowNodes(nodesRef.current),
        sanitizeFlowEdges(edgesRef.current)
      );
      if (success) {
        setHasUnsavedChanges(false);
      }
    }, 1000);
  }, [flowId, persistFlow]);

  // Load flow data when available
  useEffect(() => {
    if (flowData) {
      const safeNodes = sanitizeFlowNodes(flowData.nodes.length > 0 ? flowData.nodes : defaultNodes);
      const safeEdges = sanitizeFlowEdges(flowData.edges || defaultEdges);

      setNodes(safeNodes);
      setEdges(safeEdges);

      isInitialLoadRef.current = true;
      setHasUnsavedChanges(false);
      
      // Reset initial load flag after a short delay
      setTimeout(() => {
        isInitialLoadRef.current = false;
      }, 500);
    }
  }, [flowData]);


  const addNode = useCallback((type: NodeType) => {
    const id = `node-${Date.now()}-${Math.random().toString(36).substr(2, 9)}`;
    
    // Calculate position in the center of the current viewport
    let centerX = 250;
    let centerY = 150 + nodes.length * 80;
    
    if (reactFlowInstance) {
      try {
        const viewport = reactFlowInstance.getViewport();
        // Get the visible area dimensions (approximate)
        const viewportWidth = window.innerWidth * 0.7; // Account for sidebar
        const viewportHeight = window.innerHeight - 100; // Account for header
        
        // Calculate center of visible area in flow coordinates
        centerX = (-viewport.x + viewportWidth / 2) / viewport.zoom;
        centerY = (-viewport.y + viewportHeight / 2) / viewport.zoom;
        
        // Add slight random offset to prevent stacking
        centerX += Math.random() * 100 - 50;
        centerY += Math.random() * 100 - 50;
      } catch (e) {
        console.log('[FlowContext] Could not get viewport, using fallback position');
      }
    }

    const nodeDefaults: Record<NodeType, Partial<Node["data"]>> = {
      start: { label: "Start" },
      message: { 
        label: "Message", 
        content: "Enter your message here...", 
        buttons: [], // Supports both inline and keyboard buttons
        imageUrl: "",
        messageMode: "send", // "send" = auto-continue, "input" = wait for user input
        inputTimeout: 0, // 0 = no timeout
        inputTimeoutUnit: "minutes",
        fallbackNodeId: "", // Node to go to on timeout
      },
      condition: { label: "Condition", conditionType: "has_tag", conditionValue: "" },
      action: { label: "Action", actionType: "set_variable", variableName: "", variableValue: "", tagName: "" },
      delay: { label: "Delay", duration: 1, unit: "seconds" },
      webhook: { label: "Webhook", url: "", method: "POST", body: "" },
      checklist: { 
        label: "Checklist", 
        content: "Select your interests:",
        checklistItems: [], // Array of { id, label, value, linkedTag }
        draftVariable: "selection_draft", // Variable to store temp state
        doneButtonLabel: "Done",
        doneTargetNodeId: "", // Node to go to after Done
        selectedIcon: "☑",
        unselectedIcon: "☐",
        initFromTags: true, // Initialize state from existing user tags
      },
    };

    const newNode: Node = {
      id,
      type,
      position: { x: centerX, y: centerY },
      data: nodeDefaults[type],
    };

    console.log('[FlowContext] Adding new node:', newNode.id, 'type:', type, 'position:', newNode.position);
    
    setNodes((nds) => {
      const updated = [...nds, newNode];
      console.log('[FlowContext] Nodes after add:', updated.length);
      // Trigger auto-save after adding node
      setTimeout(() => triggerAutoSave(), 100);
      return updated;
    });
  }, [nodes.length, reactFlowInstance, triggerAutoSave]);

  const updateNode = useCallback((nodeId: string, data: Partial<Node["data"]>) => {
    setNodes((nds) =>
      nds.map((node) =>
        node.id === nodeId
          ? { ...node, data: { ...node.data, ...data } }
          : node
      )
    );
  }, []);

  const deleteSelectedEdge = useCallback(() => {
    if (selectedEdge) {
      setEdges((eds) => {
        const filtered = eds.filter((e) => e.id !== selectedEdge.id);
        // Trigger auto-save after deleting edge
        setTimeout(() => triggerAutoSave(), 100);
        return filtered;
      });
      setSelectedEdge(null);
    }
  }, [selectedEdge, triggerAutoSave]);

  const updateEdgeColor = useCallback((edgeId: string, color: string) => {
    setEdges((eds) =>
      eds.map((edge) =>
        edge.id === edgeId
          ? { ...edge, style: { ...edge.style, stroke: color, strokeWidth: 2 } }
          : edge
      )
    );
  }, []);

  const handleSaveFlow = useCallback(async () => {
    const success = await persistFlow(
      sanitizeFlowNodes(nodes),
      sanitizeFlowEdges(edges)
    );
    if (success) {
      setHasUnsavedChanges(false);
    }
    return success;
  }, [nodes, edges, persistFlow]);

  return (
    <FlowContext.Provider
      value={{
        nodes,
        edges,
        setNodes,
        setEdges,
        addNode,
        updateNode,
        selectedNode,
        setSelectedNode,
        selectedEdge,
        setSelectedEdge,
        deleteSelectedEdge,
        updateEdgeColor,
        simulationOpen,
        setSimulationOpen,
        saveFlow: handleSaveFlow,
        isLoading,
        isSaving,
        flowName,
        flowNotes,
        isActive,
        unknownInputHandler,
        edgeColor,
        setEdgeColor,
        hasUnsavedChanges,
        updateFlowName,
        updateFlowNotes,
        updateUnknownInputHandler,
        triggerAutoSave,
      }}
    >
      {children}
    </FlowContext.Provider>
  );
}
