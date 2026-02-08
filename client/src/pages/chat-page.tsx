import { useChat } from "@/hooks/use-chat";
import { useStoreContext } from "@/hooks/use-store-context";
import { useState, useRef, useEffect } from "react";
import { Send, Bot, User, Loader2, Sparkles } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { ScrollArea } from "@/components/ui/scroll-area";
import { cn } from "@/lib/utils";
import { motion, AnimatePresence } from "framer-motion";

type Message = {
  role: 'user' | 'assistant';
  content: string;
};

export default function ChatPage() {
  const { activeStoreId } = useStoreContext();
  const chatMutation = useChat();
  const [input, setInput] = useState("");
  const [messages, setMessages] = useState<Message[]>([
    { role: 'assistant', content: 'Hello! I can help you analyze your inventory, suggest reorders, or find sales trends. What would you like to know?' }
  ]);
  const bottomRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages]);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!input.trim() || !activeStoreId) return;

    const newMessages: Message[] = [...messages, { role: 'user', content: input }];
    setMessages(newMessages);
    setInput("");

    chatMutation.mutate(
      { 
        storeId: activeStoreId, 
        message: input,
        history: messages.slice(-5) // Send last 5 messages for context
      }, 
      {
        onSuccess: (data) => {
          setMessages([...newMessages, { role: 'assistant', content: data.response }]);
        }
      }
    );
  };

  return (
    <div className="h-[calc(100vh-120px)] flex flex-col bg-card rounded-2xl shadow-sm border overflow-hidden">
      <div className="p-4 border-b bg-muted/20 flex items-center gap-2">
        <Sparkles className="w-5 h-5 text-primary" />
        <h2 className="font-semibold">AI Assistant</h2>
      </div>

      <ScrollArea className="flex-1 p-4">
        <div className="space-y-6">
          {messages.map((m, i) => (
            <motion.div 
              key={i} 
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              className={cn(
                "flex gap-3 max-w-[80%]",
                m.role === 'user' ? "ml-auto flex-row-reverse" : ""
              )}
            >
              <div className={cn(
                "w-8 h-8 rounded-full flex items-center justify-center shrink-0",
                m.role === 'assistant' ? "bg-primary text-primary-foreground" : "bg-muted text-muted-foreground"
              )}>
                {m.role === 'assistant' ? <Bot className="w-5 h-5" /> : <User className="w-5 h-5" />}
              </div>
              <div className={cn(
                "p-4 rounded-2xl text-sm leading-relaxed",
                m.role === 'assistant' 
                  ? "bg-muted/30 text-foreground rounded-tl-none" 
                  : "bg-primary text-primary-foreground rounded-tr-none shadow-md shadow-primary/20"
              )}>
                {m.content}
              </div>
            </motion.div>
          ))}
          {chatMutation.isPending && (
            <div className="flex gap-3">
              <div className="w-8 h-8 rounded-full bg-primary flex items-center justify-center shrink-0">
                <Bot className="w-5 h-5 text-primary-foreground" />
              </div>
              <div className="bg-muted/30 p-4 rounded-2xl rounded-tl-none flex gap-1">
                <span className="w-2 h-2 bg-foreground/40 rounded-full animate-bounce" style={{ animationDelay: "0ms" }}/>
                <span className="w-2 h-2 bg-foreground/40 rounded-full animate-bounce" style={{ animationDelay: "150ms" }}/>
                <span className="w-2 h-2 bg-foreground/40 rounded-full animate-bounce" style={{ animationDelay: "300ms" }}/>
              </div>
            </div>
          )}
          <div ref={bottomRef} />
        </div>
      </ScrollArea>

      <div className="p-4 border-t bg-background">
        <form onSubmit={handleSubmit} className="flex gap-2">
          <Input 
            value={input} 
            onChange={(e) => setInput(e.target.value)}
            placeholder="Ask about your inventory..." 
            className="flex-1 rounded-xl"
            disabled={chatMutation.isPending}
          />
          <Button type="submit" size="icon" className="rounded-xl" disabled={chatMutation.isPending || !input.trim()}>
            <Send className="w-4 h-4" />
          </Button>
        </form>
      </div>
    </div>
  );
}
