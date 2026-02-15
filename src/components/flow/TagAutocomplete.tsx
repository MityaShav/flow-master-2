import { useState, useEffect, useRef } from "react";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Check, Plus, ChevronDown, Tag } from "lucide-react";
import { cn } from "@/lib/utils";
import { supabase } from "@/integrations/supabase/client";

interface TagAutocompleteProps {
  value: string;
  onChange: (value: string) => void;
  placeholder?: string;
  className?: string;
  botId?: string;
}

export function TagAutocomplete({ 
  value, 
  onChange, 
  placeholder = "Select or create tag...",
  className,
  botId
}: TagAutocompleteProps) {
  const [isOpen, setIsOpen] = useState(false);
  const [inputValue, setInputValue] = useState(value);
  const [existingTags, setExistingTags] = useState<string[]>([]);
  const [isLoading, setIsLoading] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);
  const dropdownRef = useRef<HTMLDivElement>(null);

  // Fetch existing tags from the database
  useEffect(() => {
    const fetchTags = async () => {
      setIsLoading(true);
      try {
        // Get all unique tags from telegram_users
        const { data, error } = await supabase
          .from('telegram_users')
          .select('tags')
          .not('tags', 'is', null);

        if (error) {
          console.error('Error fetching tags:', error);
          return;
        }

        // Extract and normalize all unique tags
        const allTags = new Set<string>();
        data?.forEach(user => {
          const userTags = user.tags as string[] | null;
          userTags?.forEach(tag => {
            if (tag && tag.trim()) {
              allTags.add(tag.toLowerCase().trim());
            }
          });
        });

        setExistingTags(Array.from(allTags).sort());
      } catch (error) {
        console.error('Error fetching tags:', error);
      } finally {
        setIsLoading(false);
      }
    };

    fetchTags();
  }, [botId]);

  // Close dropdown when clicking outside
  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      if (
        dropdownRef.current &&
        !dropdownRef.current.contains(event.target as Node) &&
        inputRef.current &&
        !inputRef.current.contains(event.target as Node)
      ) {
        setIsOpen(false);
      }
    };

    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  // Sync inputValue with value prop
  useEffect(() => {
    setInputValue(value);
  }, [value]);

  // Normalize tag: lowercase, trim, replace spaces with underscores
  const normalizeTag = (tag: string) => {
    return tag.toLowerCase().trim().replace(/\s+/g, '_');
  };

  // Filter tags based on input
  const filteredTags = existingTags.filter(tag =>
    tag.toLowerCase().includes(inputValue.toLowerCase())
  );

  // Check if input matches existing tag (case-insensitive)
  const inputMatchesExisting = existingTags.some(
    tag => tag.toLowerCase() === inputValue.toLowerCase()
  );

  // Check if normalized input would create a duplicate
  const normalizedInput = normalizeTag(inputValue);
  const wouldCreateDuplicate = existingTags.some(
    tag => normalizeTag(tag) === normalizedInput
  );

  const handleSelectTag = (tag: string) => {
    const normalized = normalizeTag(tag);
    setInputValue(normalized);
    onChange(normalized);
    setIsOpen(false);
  };

  const handleCreateTag = () => {
    const normalized = normalizedInput;
    if (normalized && !wouldCreateDuplicate) {
      setInputValue(normalized);
      onChange(normalized);
      setIsOpen(false);
    }
  };

  const handleInputChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const newValue = e.target.value;
    setInputValue(newValue);
    if (!isOpen) setIsOpen(true);
    
    // Also update parent with normalized value as user types
    onChange(normalizeTag(newValue));
  };

  const handleInputFocus = () => {
    setIsOpen(true);
  };

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === 'Enter') {
      e.preventDefault();
      if (filteredTags.length > 0 && !inputMatchesExisting) {
        handleSelectTag(filteredTags[0]);
      } else if (inputValue && !wouldCreateDuplicate) {
        handleCreateTag();
      }
    } else if (e.key === 'Escape') {
      setIsOpen(false);
    }
  };

  return (
    <div className={cn("relative", className)}>
      <div className="relative">
        <Tag className="absolute left-2 top-1/2 -translate-y-1/2 w-3.5 h-3.5 text-muted-foreground" />
        <Input
          ref={inputRef}
          value={inputValue}
          onChange={handleInputChange}
          onFocus={handleInputFocus}
          onKeyDown={handleKeyDown}
          placeholder={placeholder}
          className="h-7 text-xs font-mono pl-7 pr-7"
        />
        <ChevronDown 
          className={cn(
            "absolute right-2 top-1/2 -translate-y-1/2 w-3.5 h-3.5 text-muted-foreground transition-transform",
            isOpen && "rotate-180"
          )}
          onClick={() => setIsOpen(!isOpen)}
        />
      </div>

      {isOpen && (
        <div
          ref={dropdownRef}
          className="absolute z-50 top-full left-0 right-0 mt-1 bg-popover border border-border rounded-md shadow-lg max-h-[200px] overflow-y-auto"
        >
          {isLoading ? (
            <div className="px-3 py-2 text-xs text-muted-foreground">
              Loading tags...
            </div>
          ) : (
            <>
              {/* Existing tags */}
              {filteredTags.length > 0 && (
                <div className="py-1">
                  <div className="px-2 py-1 text-[10px] text-muted-foreground uppercase tracking-wide">
                    Existing Tags
                  </div>
                  {filteredTags.slice(0, 10).map((tag) => (
                    <button
                      key={tag}
                      className={cn(
                        "w-full px-3 py-1.5 text-xs text-left hover:bg-accent flex items-center gap-2",
                        value === tag && "bg-accent"
                      )}
                      onClick={() => handleSelectTag(tag)}
                    >
                      <span className="font-mono">{tag}</span>
                      {value === tag && <Check className="w-3 h-3 ml-auto text-primary" />}
                    </button>
                  ))}
                  {filteredTags.length > 10 && (
                    <div className="px-3 py-1 text-[10px] text-muted-foreground">
                      +{filteredTags.length - 10} more...
                    </div>
                  )}
                </div>
              )}

              {/* Create new tag option */}
              {inputValue && !wouldCreateDuplicate && (
                <>
                  {filteredTags.length > 0 && <div className="border-t border-border" />}
                  <button
                    className="w-full px-3 py-2 text-xs text-left hover:bg-accent flex items-center gap-2 text-primary"
                    onClick={handleCreateTag}
                  >
                    <Plus className="w-3 h-3" />
                    <span>Create new tag: </span>
                    <code className="font-mono bg-muted px-1 rounded">{normalizedInput}</code>
                  </button>
                </>
              )}

              {/* Duplicate warning */}
              {inputValue && wouldCreateDuplicate && !inputMatchesExisting && (
                <div className="px-3 py-2 text-xs text-amber-500 flex items-center gap-2">
                  <span>⚠️ Tag "{normalizedInput}" already exists</span>
                </div>
              )}

              {/* Empty state */}
              {filteredTags.length === 0 && !inputValue && (
                <div className="px-3 py-3 text-xs text-muted-foreground text-center">
                  No tags yet. Type to create one.
                </div>
              )}
            </>
          )}
        </div>
      )}
    </div>
  );
}
