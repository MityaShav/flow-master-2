 import { memo, useMemo } from "react";
 import {
   ReactFlow,
   MiniMap,
   Controls,
   Background,
   BackgroundVariant,
   Node,
   Edge,
 } from "@xyflow/react";
 import "@xyflow/react/dist/style.css";
 import { useButtonAnalytics, ButtonAnalytics } from "@/hooks/useAnalytics";
 import { Skeleton } from "@/components/ui/skeleton";
 import { BarChart3 } from "lucide-react";
 
 interface FlowAnalyticsModeProps {
   botId: string;
   flowId: string;
   nodes: Node[];
   edges: Edge[];
 }
 
 // Analytics overlay node that shows click data
 const AnalyticsOverlayNode = memo(({ data, selected }: { data: any; selected?: boolean }) => {
   const clicks = data.analyticsClicks || 0;
   const buttons = data.analyticsButtons || [];
 
   return (
     <div
       className={`
         min-w-[200px] max-w-[280px] rounded-xl border-2 transition-all duration-200
         ${selected ? "border-primary shadow-glow" : "border-flow-node-border"}
         bg-flow-node relative
       `}
     >
       {/* Original node content simplified */}
       <div className="px-4 py-3 border-b border-flow-node-border">
         <span className="text-sm font-medium text-foreground">{data.label as string}</span>
       </div>
 
       <div className="px-4 py-3">
         <p className="text-xs text-muted-foreground line-clamp-2">
           {data.content as string || "No content"}
         </p>
 
         {/* Button click analytics */}
         {buttons.length > 0 && (
           <div className="mt-3 space-y-2">
             {buttons.map((btn: { label: string; clicks: number }) => (
               <div
                 key={btn.label}
                 className="flex items-center justify-between px-2 py-1.5 rounded-md bg-primary/10 border border-primary/20"
               >
                 <span className="text-xs font-medium text-foreground">{btn.label}</span>
                 <span className="text-xs font-bold text-primary">{btn.clicks} clicks</span>
               </div>
             ))}
           </div>
         )}
 
         {/* Total clicks badge */}
         {clicks > 0 && (
           <div className="absolute -top-2 -right-2 bg-primary text-primary-foreground text-xs font-bold px-2 py-1 rounded-full shadow-lg">
             {clicks} clicks
           </div>
         )}
       </div>
     </div>
   );
 });
 
 AnalyticsOverlayNode.displayName = "AnalyticsOverlayNode";
 
 const analyticsNodeTypes = {
   message: AnalyticsOverlayNode,
   condition: AnalyticsOverlayNode,
   action: AnalyticsOverlayNode,
   checklist: AnalyticsOverlayNode,
   delay: AnalyticsOverlayNode,
   webhook: AnalyticsOverlayNode,
   start: AnalyticsOverlayNode,
 };
 
 export function FlowAnalyticsMode({ botId, flowId, nodes, edges }: FlowAnalyticsModeProps) {
   const { data: buttonAnalytics, isLoading } = useButtonAnalytics(botId, flowId);
 
   // Merge analytics data into nodes
   const analyticsNodes = useMemo(() => {
     if (!buttonAnalytics) return nodes;
 
     return nodes.map(node => {
       // Find all button clicks for this node
       const nodeClicks = buttonAnalytics.filter(b => b.nodeId === node.id);
       const totalClicks = nodeClicks.reduce((sum, b) => sum + b.clicks, 0);
 
       // Get original buttons from node data
       const originalButtons = (node.data.buttons as Array<{ id: string; label: string }>) || [];
 
       // Map clicks to buttons
       const buttonsWithClicks = originalButtons.map(btn => {
         const clickData = nodeClicks.find(c => c.buttonLabel === btn.label);
         return {
           label: btn.label,
           clicks: clickData?.clicks || 0,
         };
       });
 
       return {
         ...node,
         data: {
           ...node.data,
           analyticsClicks: totalClicks,
           analyticsButtons: buttonsWithClicks,
         },
         // Disable dragging in analytics mode
         draggable: false,
       };
     });
   }, [nodes, buttonAnalytics]);
 
   if (isLoading) {
     return (
       <div className="w-full h-full flex items-center justify-center bg-flow-bg">
         <div className="flex flex-col items-center gap-3">
           <Skeleton className="w-16 h-16 rounded-full" />
           <span className="text-muted-foreground">Loading analytics...</span>
         </div>
       </div>
     );
   }
 
   const hasAnalyticsData = buttonAnalytics && buttonAnalytics.length > 0;
 
   return (
     <div className="w-full h-full bg-flow-bg relative">
       {/* Analytics mode banner */}
       <div className="absolute top-4 left-1/2 -translate-x-1/2 z-10 bg-primary/90 text-primary-foreground px-4 py-2 rounded-full flex items-center gap-2 shadow-lg">
         <BarChart3 className="w-4 h-4" />
         <span className="text-sm font-medium">Analytics Mode</span>
         <span className="text-xs opacity-75">(Read-only)</span>
       </div>
 
       {!hasAnalyticsData && (
         <div className="absolute top-20 left-1/2 -translate-x-1/2 z-10 bg-muted/90 text-muted-foreground px-4 py-2 rounded-lg text-sm">
           No button click data available yet
         </div>
       )}
 
       <ReactFlow
         nodes={analyticsNodes}
         edges={edges.map(e => ({ ...e, animated: false }))}
         nodeTypes={analyticsNodeTypes}
         fitView
         nodesDraggable={false}
         nodesConnectable={false}
         elementsSelectable={false}
         zoomOnScroll={true}
         panOnDrag={true}
         minZoom={0.1}
         maxZoom={4}
       >
         <Controls className="glass" showInteractive={false} />
         <MiniMap
           className="glass"
           nodeColor={() => "hsl(var(--primary))"}
         />
         <Background
           variant={BackgroundVariant.Dots}
           gap={20}
           size={1}
           color="hsl(222 30% 15%)"
         />
       </ReactFlow>
     </div>
   );
 }