"use server";

import { app } from "@/lib/agents/workflow";
import { HumanMessage } from "@langchain/core/messages";

export async function runAgent(transcript: string) {
  const inputs = {
    messages: [new HumanMessage(transcript)],
  };

  const config = {
    configurable: {
      thread_id: "test-thread", // In a real app, generate unique thread IDs
    },
  };

  const results = [];
  for await (const output of await app.stream(inputs, config)) {
    for (const [key, value] of Object.entries(output)) {
      results.push({
        node: key,
        output: value,
      });
    }
  }

  return results;
}
