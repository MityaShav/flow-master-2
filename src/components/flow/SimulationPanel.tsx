import { useState, useEffect, useRef } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { X, Send, Bot, User, RotateCcw } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { ScrollArea } from "@/components/ui/scroll-area";
import { useFlowContext } from "./FlowContext";

interface NodeButton {
  id: string;
  label: string;
  targetNodeId?: string;
}

interface Message {
  id: string;
  type: "bot" | "user";
  content: string;
  buttons?: NodeButton[];
  timestamp: Date;
}

export function SimulationPanel() {
  const { simulationOpen, setSimulationOpen, nodes, edges } = useFlowContext();
  const [messages, setMessages] = useState<Message[]>([]);
  const [input, setInput] = useState("");
  const [currentNodeId, setCurrentNodeId] = useState<string | null>(null);
  const [isTyping, setIsTyping] = useState(false);
  const scrollRef = useRef<HTMLDivElement>(null);

  const resetSimulation = () => {
    setMessages([]);
    setCurrentNodeId(null);
    setInput("");
    
    // Find start node and begin simulation
    const startNode = nodes.find(n => n.type === "start");
    if (startNode) {
      setCurrentNodeId(startNode.id);
      processNode(startNode.id);
    }
  };

  const processNode = async (nodeId: string) => {
    const node = nodes.find(n => n.id === nodeId);
    if (!node) return;

    // Find next connected node
    const outgoingEdge = edges.find(e => e.source === nodeId);
    
    switch (node.type) {
      case "start":
        if (outgoingEdge) {
          setTimeout(() => processNode(outgoingEdge.target), 300);
        }
        break;

      case "message":
        setIsTyping(true);
        await new Promise(r => setTimeout(r, 800));
        setIsTyping(false);
        
        const messageContent = node.data.content as string || "Hello!";
        const buttons = node.data.buttons as NodeButton[] | undefined;
        
        setMessages(prev => [...prev, {
          id: `msg-${Date.now()}`,
          type: "bot",
          content: messageContent,
          buttons,
          timestamp: new Date(),
        }]);
        
        if (outgoingEdge && !buttons?.length) {
          setTimeout(() => processNode(outgoingEdge.target), 500);
        } else {
          setCurrentNodeId(nodeId);
        }
        break;

      case "media":
        setIsTyping(true);
        await new Promise(r => setTimeout(r, 600));
        setIsTyping(false);
        
        setMessages(prev => [...prev, {
          id: `msg-${Date.now()}`,
          type: "bot",
          content: `📷 [${node.data.mediaType || "Media"}: ${node.data.url || "image.jpg"}]`,
          timestamp: new Date(),
        }]);
        
        if (outgoingEdge) {
          setTimeout(() => processNode(outgoingEdge.target), 500);
        }
        break;

      case "delay":
        const duration = (node.data.duration as number) || 1;
        const unit = node.data.unit as string;
        const delayMs = unit === "minutes" ? duration * 60000 : duration * 1000;
        
        setMessages(prev => [...prev, {
          id: `msg-${Date.now()}`,
          type: "bot",
          content: `⏳ Waiting ${duration} ${unit}...`,
          timestamp: new Date(),
        }]);
        
        await new Promise(r => setTimeout(r, Math.min(delayMs, 2000))); // Cap at 2s for simulation
        
        if (outgoingEdge) {
          processNode(outgoingEdge.target);
        }
        break;

      case "condition":
        // For simulation, we'll randomly pick a branch or ask user
        setMessages(prev => [...prev, {
          id: `msg-${Date.now()}`,
          type: "bot",
          content: `🔀 Checking: ${node.data.condition}`,
          buttons: [
            { id: "yes-btn", label: "Yes" },
            { id: "no-btn", label: "No" }
          ],
          timestamp: new Date(),
        }]);
        setCurrentNodeId(nodeId);
        break;

      case "action":
        setMessages(prev => [...prev, {
          id: `msg-${Date.now()}`,
          type: "bot",
          content: `⚡ Action: ${node.data.action || "executed"}`,
          timestamp: new Date(),
        }]);
        
        if (outgoingEdge) {
          setTimeout(() => processNode(outgoingEdge.target), 500);
        }
        break;

      case "variable":
        setMessages(prev => [...prev, {
          id: `msg-${Date.now()}`,
          type: "bot",
          content: `📝 Variable: ${node.data.operation} ${node.data.variableName}`,
          timestamp: new Date(),
        }]);
        
        if (outgoingEdge) {
          setTimeout(() => processNode(outgoingEdge.target), 300);
        }
        break;

      case "webhook":
        setIsTyping(true);
        await new Promise(r => setTimeout(r, 1000));
        setIsTyping(false);
        
        setMessages(prev => [...prev, {
          id: `msg-${Date.now()}`,
          type: "bot",
          content: `🌐 Webhook called: ${node.data.method} ${node.data.url || "endpoint"}`,
          timestamp: new Date(),
        }]);
        
        if (outgoingEdge) {
          setTimeout(() => processNode(outgoingEdge.target), 500);
        }
        break;
    }
  };

  const handleButtonClick = (button: NodeButton) => {
    setMessages(prev => [...prev, {
      id: `msg-${Date.now()}`,
      type: "user",
      content: button.label,
      timestamp: new Date(),
    }]);

    // If button has a target node, navigate there directly
    if (button.targetNodeId) {
      setTimeout(() => processNode(button.targetNodeId!), 500);
      return;
    }

    if (!currentNodeId) return;

    const currentNode = nodes.find(n => n.id === currentNodeId);
    if (!currentNode) return;

    if (currentNode.type === "condition") {
      // Find the appropriate edge based on button
      const yesEdge = edges.find(e => e.source === currentNodeId && e.sourceHandle === "yes");
      const noEdge = edges.find(e => e.source === currentNodeId && e.sourceHandle === "no");
      const nextEdge = button.label.toLowerCase() === "yes" ? yesEdge : noEdge;
      
      if (nextEdge) {
        setTimeout(() => processNode(nextEdge.target), 500);
      }
    } else {
      // Regular flow - find next edge
      const outgoingEdge = edges.find(e => e.source === currentNodeId);
      if (outgoingEdge) {
        setTimeout(() => processNode(outgoingEdge.target), 500);
      }
    }
  };

  const handleSendMessage = () => {
    if (!input.trim()) return;

    setMessages(prev => [...prev, {
      id: `msg-${Date.now()}`,
      type: "user",
      content: input,
      timestamp: new Date(),
    }]);
    setInput("");

    // Continue flow if waiting for input
    if (currentNodeId) {
      const outgoingEdge = edges.find(e => e.source === currentNodeId);
      if (outgoingEdge) {
        setTimeout(() => processNode(outgoingEdge.target), 500);
      }
    }
  };

  useEffect(() => {
    if (simulationOpen && messages.length === 0) {
      resetSimulation();
    }
  }, [simulationOpen]);

  useEffect(() => {
    if (scrollRef.current) {
      scrollRef.current.scrollTop = scrollRef.current.scrollHeight;
    }
  }, [messages, isTyping]);

  return (
    <AnimatePresence>
      {simulationOpen && (
        <motion.div
          initial={{ opacity: 0, x: 400 }}
          animate={{ opacity: 1, x: 0 }}
          exit={{ opacity: 0, x: 400 }}
          transition={{ type: "spring", damping: 25, stiffness: 300 }}
          className="absolute right-4 top-20 bottom-4 w-[360px] z-20"
        >
          <div className="h-full glass-strong rounded-2xl flex flex-col overflow-hidden shadow-lg">
            {/* Header */}
            <div className="px-4 py-3 border-b border-border flex items-center justify-between bg-secondary/30">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-full bg-primary/20 flex items-center justify-center">
                  <Bot className="w-5 h-5 text-primary" />
                </div>
                <div>
                  <h3 className="font-semibold text-sm">Bot Simulator</h3>
                  <p className="text-xs text-muted-foreground">Test your flow</p>
                </div>
              </div>
              <div className="flex items-center gap-1">
                <Button
                  variant="ghost"
                  size="icon"
                  className="h-8 w-8"
                  onClick={resetSimulation}
                  title="Restart simulation"
                >
                  <RotateCcw className="w-4 h-4" />
                </Button>
                <Button
                  variant="ghost"
                  size="icon"
                  className="h-8 w-8"
                  onClick={() => setSimulationOpen(false)}
                >
                  <X className="w-4 h-4" />
                </Button>
              </div>
            </div>

            {/* Messages */}
            <ScrollArea className="flex-1 p-4" ref={scrollRef}>
              <div className="space-y-4">
                {messages.map((msg) => (
                  <motion.div
                    key={msg.id}
                    initial={{ opacity: 0, y: 10 }}
                    animate={{ opacity: 1, y: 0 }}
                    className={`flex ${msg.type === "user" ? "justify-end" : "justify-start"}`}
                  >
                    <div
                      className={`max-w-[85%] rounded-2xl px-4 py-2 ${
                        msg.type === "user"
                          ? "bg-primary text-primary-foreground rounded-br-md"
                          : "bg-secondary text-foreground rounded-bl-md"
                      }`}
                    >
                      <p className="text-sm whitespace-pre-wrap">{msg.content}</p>
                      {msg.buttons && msg.buttons.length > 0 && (
                        <div className="flex flex-wrap gap-2 mt-2">
                          {msg.buttons.map((btn) => (
                            <Button
                              key={btn.id}
                              variant="outline"
                              size="sm"
                              className="h-7 text-xs bg-background/50 hover:bg-background"
                              onClick={() => handleButtonClick(btn)}
                            >
                              {btn.label}
                            </Button>
                          ))}
                        </div>
                      )}
                    </div>
                  </motion.div>
                ))}
                
                {isTyping && (
                  <motion.div
                    initial={{ opacity: 0 }}
                    animate={{ opacity: 1 }}
                    className="flex justify-start"
                  >
                    <div className="bg-secondary rounded-2xl rounded-bl-md px-4 py-3">
                      <div className="flex gap-1">
                        <span className="w-2 h-2 bg-muted-foreground/50 rounded-full animate-bounce" style={{ animationDelay: "0ms" }} />
                        <span className="w-2 h-2 bg-muted-foreground/50 rounded-full animate-bounce" style={{ animationDelay: "150ms" }} />
                        <span className="w-2 h-2 bg-muted-foreground/50 rounded-full animate-bounce" style={{ animationDelay: "300ms" }} />
                      </div>
                    </div>
                  </motion.div>
                )}
              </div>
            </ScrollArea>

            {/* Input */}
            <div className="p-4 border-t border-border bg-secondary/20">
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  handleSendMessage();
                }}
                className="flex gap-2"
              >
                <Input
                  value={input}
                  onChange={(e) => setInput(e.target.value)}
                  placeholder="Type a message..."
                  className="flex-1 bg-background/50"
                />
                <Button type="submit" size="icon" className="shrink-0">
                  <Send className="w-4 h-4" />
                </Button>
              </form>
            </div>
          </div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
