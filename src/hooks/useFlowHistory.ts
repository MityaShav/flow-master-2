import { useState, useCallback, useRef } from "react";
import { Node, Edge } from "@xyflow/react";

interface HistoryState {
  nodes: Node[];
  edges: Edge[];
}

interface UseFlowHistoryReturn {
  canUndo: boolean;
  canRedo: boolean;
  undo: () => HistoryState | null;
  redo: () => HistoryState | null;
  pushState: (nodes: Node[], edges: Edge[]) => void;
  clearHistory: () => void;
}

const MAX_HISTORY_SIZE = 50;

export function useFlowHistory(): UseFlowHistoryReturn {
  const [history, setHistory] = useState<HistoryState[]>([]);
  const [currentIndex, setCurrentIndex] = useState(-1);
  const isInternalChange = useRef(false);

  const canUndo = currentIndex > 0;
  const canRedo = currentIndex < history.length - 1;

  const pushState = useCallback((nodes: Node[], edges: Edge[]) => {
    // Don't push if this is an internal change from undo/redo
    if (isInternalChange.current) {
      isInternalChange.current = false;
      return;
    }

    setHistory((prev) => {
      // Remove any states after current index (when branching from an undo)
      const newHistory = prev.slice(0, currentIndex + 1);
      
      // Add new state
      newHistory.push({ 
        nodes: JSON.parse(JSON.stringify(nodes)), 
        edges: JSON.parse(JSON.stringify(edges)) 
      });
      
      // Limit history size
      if (newHistory.length > MAX_HISTORY_SIZE) {
        newHistory.shift();
        setCurrentIndex((idx) => Math.max(0, idx - 1));
        return newHistory;
      }
      
      setCurrentIndex(newHistory.length - 1);
      return newHistory;
    });
  }, [currentIndex]);

  const undo = useCallback((): HistoryState | null => {
    if (!canUndo) return null;
    
    isInternalChange.current = true;
    const newIndex = currentIndex - 1;
    setCurrentIndex(newIndex);
    return history[newIndex];
  }, [canUndo, currentIndex, history]);

  const redo = useCallback((): HistoryState | null => {
    if (!canRedo) return null;
    
    isInternalChange.current = true;
    const newIndex = currentIndex + 1;
    setCurrentIndex(newIndex);
    return history[newIndex];
  }, [canRedo, currentIndex, history]);

  const clearHistory = useCallback(() => {
    setHistory([]);
    setCurrentIndex(-1);
  }, []);

  return {
    canUndo,
    canRedo,
    undo,
    redo,
    pushState,
    clearHistory,
  };
}
