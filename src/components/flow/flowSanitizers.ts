import { Edge, Node } from "@xyflow/react";

/**
 * React Flow nodes/edges contain runtime-only fields (selected, dragging, measured, etc.).
 * Persisting them causes unstable editor behavior (flicker, snapping back positions).
 *
 * We store a minimal, stable model instead.
 */
export function sanitizeFlowNodes(nodes: Node[]): Node[] {
  return nodes.map((n) => {
    return {
      id: n.id,
      type: n.type,
      position: n.position,
      data: n.data,
    } as Node;
  });
}

export function sanitizeFlowEdges(edges: Edge[]): Edge[] {
  return edges.map((e) => {
    return {
      id: e.id,
      source: e.source,
      target: e.target,
      sourceHandle: e.sourceHandle,
      targetHandle: e.targetHandle,
      // Force all edges to the new design
      type: "conditional",
      style: {
        strokeWidth: 2,
        ...(e.style || {}),
      },
      data: e.data,
      label: e.label,
      markerEnd: e.markerEnd,
      markerStart: e.markerStart,
      animated: e.animated,
    } as Edge;
  });
}
