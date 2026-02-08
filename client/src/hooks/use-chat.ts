import { useMutation } from "@tanstack/react-query";
import { api } from "@shared/routes";
import { z } from "zod";

type ChatInput = z.infer<typeof api.chat.ask.input>;

export function useChat() {
  return useMutation({
    mutationFn: async (data: ChatInput) => {
      const res = await fetch(api.chat.ask.path, {
        method: api.chat.ask.method,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(data),
        credentials: "include",
      });
      if (!res.ok) throw new Error("Failed to send message");
      return api.chat.ask.responses[200].parse(await res.json());
    },
  });
}
