import { memo } from "react";
import { BaseEdge, EdgeProps, getBezierPath, EdgeLabelRenderer } from "@xyflow/react";

export const ConditionalEdge = memo(({
  id,
  sourceX,
  sourceY,
  targetX,
  targetY,
  sourcePosition,
  targetPosition,
  style = {},
  data,
  markerEnd,
  selected,
  sourceHandleId,
}: EdgeProps) => {
  const [edgePath, labelX, labelY] = getBezierPath({
    sourceX,
    sourceY,
    sourcePosition,
    targetX,
    targetY,
    targetPosition,
    curvature: 0.4,
  });

  // Determine if this is a TRUE or FALSE branch based on sourceHandle
  const isYesBranch = sourceHandleId === "yes";
  const isNoBranch = sourceHandleId === "no";
  
  // Get the edge color, defaulting based on branch type
  let strokeColor = style?.stroke as string || "hsl(187 85% 53%)";
  
  if (isYesBranch && !style?.stroke) {
    strokeColor = "hsl(142 76% 46%)"; // Green for TRUE
  } else if (isNoBranch && !style?.stroke) {
    strokeColor = "hsl(0 72% 51%)"; // Red for FALSE
  }

  const strokeWidth = selected ? 4 : (style?.strokeWidth as number) || 2;

  return (
    <>
      <BaseEdge
        id={id}
        path={edgePath}
        markerEnd={markerEnd}
        style={{
          ...style,
          stroke: strokeColor,
          strokeWidth,
          transition: "stroke-width 0.2s ease",
        }}
      />
      {/* Show TRUE/FALSE label for condition branches */}
      {(isYesBranch || isNoBranch) && (
        <EdgeLabelRenderer>
          <div
            style={{
              position: "absolute",
              transform: `translate(-50%, -50%) translate(${labelX}px,${labelY}px)`,
              pointerEvents: "none",
            }}
            className="nodrag nopan"
          >
            <span
              className={`text-[10px] font-semibold px-1.5 py-0.5 rounded ${
                isYesBranch 
                  ? "bg-success/20 text-success border border-success/30" 
                  : "bg-destructive/20 text-destructive border border-destructive/30"
              }`}
            >
              {isYesBranch ? "TRUE" : "FALSE"}
            </span>
          </div>
        </EdgeLabelRenderer>
      )}
    </>
  );
});

ConditionalEdge.displayName = "ConditionalEdge";
