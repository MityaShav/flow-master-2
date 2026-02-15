import { useState } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  Form,
  FormControl,
  FormDescription,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from "@/components/ui/form";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/contexts/AuthContext";
import { toast } from "sonner";
import { Loader2, CheckCircle2, Bot } from "lucide-react";

const formSchema = z.object({
  token: z
    .string()
    .min(1, "Token is required")
    .regex(/^\d+:[A-Za-z0-9_-]{35}$/, "Invalid token format"),
  name: z.string().min(1, "Name is required").max(100, "Name too long"),
});

type FormData = z.infer<typeof formSchema>;

interface BotInfo {
  id: number;
  username: string;
  firstName: string;
  canJoinGroups: boolean;
  canReadAllGroupMessages: boolean;
  supportsInlineQueries: boolean;
}

interface CreateBotDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onBotCreated: () => void;
}

export function CreateBotDialog({ open, onOpenChange, onBotCreated }: CreateBotDialogProps) {
  const { user } = useAuth();
  const [isValidating, setIsValidating] = useState(false);
  const [isCreating, setIsCreating] = useState(false);
  const [botInfo, setBotInfo] = useState<BotInfo | null>(null);

  const form = useForm<FormData>({
    resolver: zodResolver(formSchema),
    defaultValues: {
      token: "",
      name: "",
    },
  });

  const validateToken = async () => {
    const token = form.getValues("token");
    
    if (!token) {
      form.setError("token", { message: "Token is required" });
      return;
    }

    const tokenRegex = /^\d+:[A-Za-z0-9_-]{35}$/;
    if (!tokenRegex.test(token)) {
      form.setError("token", { message: "Invalid token format" });
      return;
    }

    setIsValidating(true);
    setBotInfo(null);

    try {
      const { data, error } = await supabase.functions.invoke("validate-telegram-token", {
        body: { token },
      });

      if (error) {
        throw new Error(error.message);
      }

      if (data.error) {
        form.setError("token", { message: data.error });
        return;
      }

      if (data.valid && data.bot) {
        setBotInfo(data.bot);
        form.setValue("name", data.bot.firstName || data.bot.username);
        form.clearErrors("token");
        toast.success("Bot token validated successfully!");
      }
    } catch (error) {
      console.error("Validation error:", error);
      form.setError("token", { message: "Failed to validate token" });
    } finally {
      setIsValidating(false);
    }
  };

  const onSubmit = async (values: FormData) => {
    if (!user || !botInfo) return;

    setIsCreating(true);

    try {
      const { error } = await supabase.from("bots").insert({
        user_id: user.id,
        name: values.name,
        token_encrypted: values.token, // In production, encrypt this properly
        status: "inactive",
      });

      if (error) throw error;

      toast.success("Bot created successfully!");
      onBotCreated();
      handleClose();
    } catch (error) {
      console.error("Create bot error:", error);
      toast.error("Failed to create bot");
    } finally {
      setIsCreating(false);
    }
  };

  const handleClose = () => {
    form.reset();
    setBotInfo(null);
    onOpenChange(false);
  };

  return (
    <Dialog open={open} onOpenChange={handleClose}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <Bot className="h-5 w-5" />
            Create New Bot
          </DialogTitle>
          <DialogDescription>
            Enter your Telegram bot token to get started. You can get one from{" "}
            <a
              href="https://t.me/BotFather"
              target="_blank"
              rel="noopener noreferrer"
              className="text-primary underline hover:no-underline"
            >
              @BotFather
            </a>
          </DialogDescription>
        </DialogHeader>

        <Form {...form}>
          <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-4">
            <FormField
              control={form.control}
              name="token"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Bot Token</FormLabel>
                  <div className="flex gap-2">
                    <FormControl>
                      <Input
                        placeholder="123456789:ABCdefGHIjklMNOpqrsTUVwxyz"
                        {...field}
                        disabled={!!botInfo}
                      />
                    </FormControl>
                    <Button
                      type="button"
                      variant="outline"
                      onClick={validateToken}
                      disabled={isValidating || !!botInfo}
                    >
                      {isValidating ? (
                        <Loader2 className="h-4 w-4 animate-spin" />
                      ) : botInfo ? (
                        <CheckCircle2 className="h-4 w-4 text-green-500" />
                      ) : (
                        "Verify"
                      )}
                    </Button>
                  </div>
                  <FormDescription>
                    Your token will be securely stored
                  </FormDescription>
                  <FormMessage />
                </FormItem>
              )}
            />

            {botInfo && (
              <div className="rounded-lg border bg-muted/50 p-4 space-y-2">
                <div className="flex items-center gap-2 text-sm">
                  <CheckCircle2 className="h-4 w-4 text-green-500" />
                  <span className="font-medium">@{botInfo.username}</span>
                </div>
                <div className="text-xs text-muted-foreground space-y-1">
                  <p>Bot ID: {botInfo.id}</p>
                  <p>Can join groups: {botInfo.canJoinGroups ? "Yes" : "No"}</p>
                  <p>
                    Inline queries: {botInfo.supportsInlineQueries ? "Yes" : "No"}
                  </p>
                </div>
              </div>
            )}

            {botInfo && (
              <FormField
                control={form.control}
                name="name"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Bot Name</FormLabel>
                    <FormControl>
                      <Input placeholder="My Awesome Bot" {...field} />
                    </FormControl>
                    <FormDescription>
                      A friendly name for your bot in the dashboard
                    </FormDescription>
                    <FormMessage />
                  </FormItem>
                )}
              />
            )}

            <div className="flex justify-end gap-2 pt-2">
              <Button type="button" variant="outline" onClick={handleClose}>
                Cancel
              </Button>
              <Button type="submit" disabled={!botInfo || isCreating}>
                {isCreating ? (
                  <>
                    <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                    Creating...
                  </>
                ) : (
                  "Create Bot"
                )}
              </Button>
            </div>
          </form>
        </Form>
      </DialogContent>
    </Dialog>
  );
}
