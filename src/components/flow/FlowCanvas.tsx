import { useCallback, useEffect } from "react";
import {
  ReactFlow,
  MiniMap,
  Controls,
  Background,
  addEdge,
  Connection,
  BackgroundVariant,
  Node,
  NodeChange,
  EdgeChange,
  applyNodeChanges,
  applyEdgeChanges,
  ConnectionLineType,
  Edge,
  SelectionMode,
} from "@xyflow/react";
import "@xyflow/react/dist/style.css";
import { MessageNode } from "./nodes/MessageNode";
import { ConditionNode } from "./nodes/ConditionNode";
import { ActionNode } from "./nodes/ActionNode";
import { StartNode } from "./nodes/StartNode";
import { DelayNode } from "./nodes/DelayNode";
import { WebhookNode } from "./nodes/WebhookNode";
import { ChecklistNode } from "./nodes/ChecklistNode";
import { NodeEditorPanel } from "./NodeEditorPanel";
import { EdgeColorPicker } from "./EdgeColorPicker";
import { ConditionalEdge } from "./edges/ConditionalEdge";
import { useFlowContext } from "./FlowContext";
import { Loader2 } from "lucide-react";

const nodeTypes = {
  message: MessageNode,
  condition: ConditionNode,
  action: ActionNode,
  start: StartNode,
  delay: DelayNode,
  webhook: WebhookNode,
  checklist: ChecklistNode,
};

const edgeTypes = {
  conditional: ConditionalEdge,
};

export function FlowCanvas() {
  const { 
    nodes, 
    edges, 
    setNodes, 
    setEdges,
    selectedNode,
    setSelectedNode,
    selectedEdge,
    setSelectedEdge,
    deleteSelectedEdge,
    updateEdgeColor,
    isLoading,
    edgeColor,
    triggerAutoSave,
  } = useFlowContext();

  // Handle keyboard shortcuts
  useEffect(() => {
    const handleKeyDown = (event: KeyboardEvent) => {
      if ((event.key === "Delete" || event.key === "Backspace") && selectedEdge) {
        event.preventDefault();
        deleteSelectedEdge();
      }
    };

    document.addEventListener("keydown", handleKeyDown);
    return () => document.removeEventListener("keydown", handleKeyDown);
  }, [selectedEdge, deleteSelectedEdge]);

  const onNodesChange = useCallback(
    (changes: NodeChange[]) => {
      // Check if there are changes that should trigger auto-save:
      // - remove: node deletion
      // - position: node movement
      const shouldAutoSave = changes.some(
        (change) => change.type === "remove" || change.type === "position"
      );
      
      setNodes((nds) => {
        const updated = applyNodeChanges(changes, nds);
        // Trigger auto-save after node deletion or movement
        if (shouldAutoSave) {
          setTimeout(() => triggerAutoSave(), 100);
        }
        return updated;
      });
    },
    [setNodes, triggerAutoSave]
  );

  const onEdgesChange = useCallback(
    (changes: EdgeChange[]) => {
      // Check if there are edge deletions
      const shouldAutoSave = changes.some((change) => change.type === "remove");
      
      setEdges((eds) => {
        const updated = applyEdgeChanges(changes, eds);
        // Trigger auto-save after edge deletion
        if (shouldAutoSave) {
          setTimeout(() => triggerAutoSave(), 100);
        }
        return updated;
      });
    },
    [setEdges, triggerAutoSave]
  );

  const onConnect = useCallback(
    (params: Connection) => {
      console.log('[FlowCanvas] New connection:', params);
      setEdges((eds) => {
        const newEdge = addEdge({ 
          ...params, 
          type: "conditional", // Use our custom conditional edge with Bezier curves
          style: { stroke: edgeColor, strokeWidth: 2 },
        }, eds);
        console.log('[FlowCanvas] Edges after connect:', newEdge.length);
        // Trigger auto-save after creating connection
        setTimeout(() => triggerAutoSave(), 100);
        return newEdge;
      });
    },
    [setEdges, edgeColor, triggerAutoSave]
  );

  const onNodeClick = useCallback(
    (_event: React.MouseEvent, node: Node) => {
      setSelectedNode(node);
      setSelectedEdge(null);
    },
    [setSelectedNode, setSelectedEdge]
  );

  const onEdgeClick = useCallback(
    (_event: React.MouseEvent, edge: Edge) => {
      // Mark the edge as selected visually
      setEdges((eds) =>
        eds.map((e) => ({
          ...e,
          selected: e.id === edge.id,
          style: {
            ...e.style,
            strokeWidth: e.id === edge.id ? 4 : 2,
          },
        }))
      );
      setSelectedEdge(edge);
      setSelectedNode(null);
    },
    [setEdges, setSelectedEdge, setSelectedNode]
  );

  const onPaneClick = useCallback(() => {
    setSelectedNode(null);
    setSelectedEdge(null);
    // Deselect all edges
    setEdges((eds) =>
      eds.map((e) => ({
        ...e,
        selected: false,
        style: {
          ...e.style,
          strokeWidth: 2,
        },
      }))
    );
  }, [setSelectedNode, setSelectedEdge, setEdges]);

  if (isLoading) {
    return (
      <div className="w-full h-full bg-flow-bg flex items-center justify-center">
        <div className="flex flex-col items-center gap-3">
          <Loader2 className="w-8 h-8 animate-spin text-primary" />
          <span className="text-muted-foreground">Loading flow...</span>
        </div>
      </div>
    );
  }

  return (
    <div className="w-full h-full bg-flow-bg relative">
      <ReactFlow
        nodes={nodes}
        edges={edges}
        onNodesChange={onNodesChange}
        onEdgesChange={onEdgesChange}
        onConnect={onConnect}
        onNodeClick={onNodeClick}
        onEdgeClick={onEdgeClick}
        onPaneClick={onPaneClick}
        nodeTypes={nodeTypes}
        edgeTypes={edgeTypes}
        fitView
        connectionLineType={ConnectionLineType.Bezier}
        defaultEdgeOptions={{
          style: { stroke: edgeColor, strokeWidth: 2 },
          type: "conditional",
        }}
        connectionRadius={30}
        snapToGrid
        snapGrid={[15, 15]}
        selectionMode={SelectionMode.Partial}
        selectionOnDrag
        panOnDrag={[1, 2]}
        selectNodesOnDrag={false}
        multiSelectionKeyCode="Control"
        minZoom={0.1}
        maxZoom={4}
      >
        <Controls className="glass" />
        <MiniMap
          className="glass"
          nodeColor={(node) => {
            switch (node.type) {
              case "start":
                return "hsl(187 85% 53%)";
              case "message":
                return "hsl(142 76% 46%)";
              case "condition":
                return "hsl(38 92% 50%)";
              case "action":
                return "hsl(280 85% 60%)";
              case "delay":
                return "hsl(215 20% 55%)";
              case "webhook":
                return "hsl(0 72% 51%)";
              default:
                return "hsl(222 30% 30%)";
            }
          }}
        />
        <Background
          variant={BackgroundVariant.Dots}
          gap={20}
          size={1}
          color="hsl(222 30% 15%)"
        />
      </ReactFlow>
      
      {/* Edge color picker when edge is selected */}
      {selectedEdge && (
        <EdgeColorPicker
          edge={selectedEdge}
          onColorChange={(color) => updateEdgeColor(selectedEdge.id, color)}
          onDelete={deleteSelectedEdge}
          onClose={() => {
            setSelectedEdge(null);
            setEdges((eds) =>
              eds.map((e) => ({
                ...e,
                selected: false,
                style: { ...e.style, strokeWidth: 2 },
              }))
            );
          }}
        />
      )}
      
      {selectedNode && (
        <NodeEditorPanel
          node={selectedNode}
          onClose={() => setSelectedNode(null)}
        />
      )}
    </div>
  );
}
