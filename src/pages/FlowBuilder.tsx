import { useParams } from "react-router-dom";
 import { useState } from "react";
import { MainLayout } from "@/components/layout/MainLayout";
import { FlowCanvas } from "@/components/flow/FlowCanvas";
import { FlowToolbar } from "@/components/flow/FlowToolbar";
import { SimulationPanel } from "@/components/flow/SimulationPanel";
import { FlowProvider } from "@/components/flow/FlowContext";
 import { FlowAnalyticsMode } from "@/components/flow/FlowAnalyticsMode";
import { ReactFlowProvider } from "@xyflow/react";
 import { Button } from "@/components/ui/button";
 import { BarChart3, Edit3 } from "lucide-react";
 import { useQuery } from "@tanstack/react-query";
 import { supabase } from "@/integrations/supabase/client";
 import type { Node, Edge } from "@xyflow/react";

export default function FlowBuilder() {
  const { flowId } = useParams<{ flowId: string }>();
   const [isAnalyticsMode, setIsAnalyticsMode] = useState(false);
 
   // Fetch flow data for analytics mode
   const { data: flowData } = useQuery({
     queryKey: ["flow-for-analytics", flowId],
     queryFn: async () => {
       const { data, error } = await supabase
         .from("flows")
         .select("content, bot_id")
         .eq("id", flowId!)
         .single();
 
       if (error) throw error;
       
        const content = data.content as unknown as { nodes: Node[]; edges: Edge[] };
       return {
         botId: data.bot_id,
         nodes: content.nodes || [],
         edges: content.edges || [],
       };
     },
     enabled: !!flowId && isAnalyticsMode,
   });

  return (
     <MainLayout 
       title={isAnalyticsMode ? "Flow Analytics" : "Flow Builder"} 
       subtitle={isAnalyticsMode ? "View real user interaction data" : "Design your conversation flow"} 
       fullWidth
     >
      <ReactFlowProvider>
        <FlowProvider flowId={flowId}>
          <div className="relative w-full h-[calc(100vh-64px)]">
             {/* Mode Toggle */}
             <div className="absolute top-4 right-4 z-20">
               <Button
                 variant={isAnalyticsMode ? "default" : "outline"}
                 size="sm"
                 onClick={() => setIsAnalyticsMode(!isAnalyticsMode)}
                 className="gap-2"
               >
                 {isAnalyticsMode ? (
                   <>
                     <Edit3 className="w-4 h-4" />
                     Edit Mode
                   </>
                 ) : (
                   <>
                     <BarChart3 className="w-4 h-4" />
                     Analytics Mode
                   </>
                 )}
               </Button>
             </div>
 
             {isAnalyticsMode && flowData ? (
               <FlowAnalyticsMode
                 botId={flowData.botId}
                 flowId={flowId!}
                 nodes={flowData.nodes}
                 edges={flowData.edges}
               />
             ) : (
               <>
                 <FlowToolbar />
                 <FlowCanvas />
                 <SimulationPanel />
               </>
             )}
          </div>
        </FlowProvider>
      </ReactFlowProvider>
    </MainLayout>
  );
}
