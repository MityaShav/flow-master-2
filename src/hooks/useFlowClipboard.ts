import { useCallback, useEffect, useState } from "react";
import { Node } from "@xyflow/react";
import { toast } from "sonner";

interface ClipboardData {
  nodes: Node[];
  timestamp: number;
}

// Storage key for clipboard data
const CLIPBOARD_KEY = "flow_clipboard";

export function useFlowClipboard(
  nodes: Node[],
  setNodes: React.Dispatch<React.SetStateAction<Node[]>>,
  getViewportCenter: () => { x: number; y: number }
) {
  const [copiedNodes, setCopiedNodes] = useState<Node[]>([]);
  const [hasCopiedData, setHasCopiedData] = useState(false);

  // Load clipboard data from sessionStorage on mount
  useEffect(() => {
    try {
      const stored = sessionStorage.getItem(CLIPBOARD_KEY);
      if (stored) {
        const data: ClipboardData = JSON.parse(stored);
        // Only use clipboard data from last 30 minutes
        if (Date.now() - data.timestamp < 30 * 60 * 1000) {
          setCopiedNodes(data.nodes);
          setHasCopiedData(data.nodes.length > 0);
        }
      }
    } catch (e) {
      console.error("Failed to load clipboard data:", e);
    }
  }, []);

  // Copy selected nodes
  const copySelectedNodes = useCallback(() => {
    const selectedNodes = nodes.filter((n) => n.selected);
    if (selectedNodes.length === 0) {
      toast.info("No nodes selected to copy");
      return;
    }

    // Deep clone nodes to avoid reference issues
    const clonedNodes = selectedNodes.map((node) => ({
      ...node,
      data: { ...node.data },
    }));

    setCopiedNodes(clonedNodes);
    setHasCopiedData(true);

    // Store in sessionStorage for persistence
    try {
      sessionStorage.setItem(
        CLIPBOARD_KEY,
        JSON.stringify({
          nodes: clonedNodes,
          timestamp: Date.now(),
        })
      );
    } catch (e) {
      console.error("Failed to save clipboard data:", e);
    }

    toast.success(`Copied ${clonedNodes.length} node(s)`);
  }, [nodes]);

  // Paste copied nodes
  const pasteNodes = useCallback(() => {
    if (copiedNodes.length === 0) {
      toast.info("Nothing to paste");
      return;
    }

    const center = getViewportCenter();

    // Calculate the centroid of copied nodes
    const avgX =
      copiedNodes.reduce((sum, n) => sum + n.position.x, 0) / copiedNodes.length;
    const avgY =
      copiedNodes.reduce((sum, n) => sum + n.position.y, 0) / copiedNodes.length;

    // Generate new nodes with unique IDs
    const newNodes: Node[] = copiedNodes.map((node, index) => {
      const newId = `node-${Date.now()}-${Math.random().toString(36).substr(2, 9)}`;

      // Deep clone the data and remove any targetNodeId references
      const newData = { ...node.data };

      // Clear button target references (they would point to old node IDs)
      if (newData.buttons && Array.isArray(newData.buttons)) {
        newData.buttons = (newData.buttons as Array<{ id: string; label: string; targetNodeId?: string; [key: string]: unknown }>).map((btn) => ({
          ...btn,
          id: `btn-${Date.now()}-${Math.random().toString(36).substr(2, 5)}`,
          targetNodeId: undefined, // Clear the connection
        }));
      }

      // Clear doneTargetNodeId for checklist nodes
      if (newData.doneTargetNodeId) {
        newData.doneTargetNodeId = undefined;
      }

      // Clear fallbackNodeId for message nodes
      if (newData.fallbackNodeId) {
        newData.fallbackNodeId = undefined;
      }

      // Position relative to center with offset for visibility
      const offsetX = node.position.x - avgX;
      const offsetY = node.position.y - avgY;

      return {
        ...node,
        id: newId,
        position: {
          x: center.x + offsetX + (index * 20), // Slight offset to prevent exact overlap
          y: center.y + offsetY + (index * 20),
        },
        data: newData,
        selected: true, // Select the new nodes
      };
    });

    // Deselect existing nodes and add new ones
    setNodes((currentNodes) => {
      const deselected = currentNodes.map((n) => ({ ...n, selected: false }));
      return [...deselected, ...newNodes];
    });

    toast.success(`Pasted ${newNodes.length} node(s)`);
  }, [copiedNodes, setNodes, getViewportCenter]);

  // Handle keyboard shortcuts
  useEffect(() => {
    const handleKeyDown = (event: KeyboardEvent) => {
      // Check if user is typing in an input field
      const target = event.target as HTMLElement;
      if (
        target.tagName === "INPUT" ||
        target.tagName === "TEXTAREA" ||
        target.isContentEditable
      ) {
        return;
      }

      const isMac = navigator.platform.toUpperCase().indexOf("MAC") >= 0;
      const modifier = isMac ? event.metaKey : event.ctrlKey;

      if (modifier && event.key === "c") {
        event.preventDefault();
        copySelectedNodes();
      } else if (modifier && event.key === "v") {
        event.preventDefault();
        pasteNodes();
      }
    };

    document.addEventListener("keydown", handleKeyDown);
    return () => document.removeEventListener("keydown", handleKeyDown);
  }, [copySelectedNodes, pasteNodes]);

  return {
    copySelectedNodes,
    pasteNodes,
    hasCopiedData,
    copiedCount: copiedNodes.length,
  };
}
