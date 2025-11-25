import { HumanMessage, BaseMessage } from "@langchain/core/messages";
import { StateGraph, END, START } from "@langchain/langgraph";
import { ChatGoogleGenerativeAI } from "@langchain/google-genai";
import { claimVerifyingAgent } from "./claim-verifying-agent";
import { citationTrackerAgent } from "./citation-tracker-agent";
import { DynamicStructuredTool } from "@langchain/core/tools";
import { z } from "zod";
import { MemorySaver } from "@langchain/langgraph";

// Define the state
interface AgentState {
  messages: BaseMessage[];
}

// Define the tools
const claimVerifierTool = new DynamicStructuredTool({
  name: "claim_verifier",
  description:
    "Verifies claims from a YouTube transcript. Input should be the full transcript text.",
  schema: z.object({
    transcript: z
      .string()
      .describe("The full transcript of the YouTube video."),
  }),
  func: async ({ transcript }) => {
    const results = await claimVerifyingAgent(transcript);
    return JSON.stringify(results, null, 2);
  },
});

const citationTrackerTool = new DynamicStructuredTool({
  name: "citation_tracker",
  description: "Tracks citations. Currently a placeholder.",
  schema: z.object({
    input: z.string().optional(),
  }),
  func: async ({ input }) => {
    const result = await citationTrackerAgent(input);
    return JSON.stringify(result);
  },
});

const tools = [claimVerifierTool, citationTrackerTool];

// Define the model
const model = new ChatGoogleGenerativeAI({
  modelName: "gemini-1.5-flash",
  apiKey: process.env.GEMINI_API_KEY,
}).bindTools(tools);

// Define the nodes
async function agentNode(state: AgentState) {
  const { messages } = state;
  const result = await model.invoke(messages);
  return { messages: [result] };
}

async function toolNode(state: AgentState) {
  const { messages } = state;
  const lastMessage = messages[messages.length - 1];

  if (
    !("tool_calls" in lastMessage) ||
    !lastMessage.tool_calls ||
    lastMessage.tool_calls.length === 0
  ) {
    return { messages: [] };
  }

  const toolCalls = lastMessage.tool_calls;
  const toolOutputs = [];

  for (const toolCall of toolCalls) {
    const tool = tools.find((t) => t.name === toolCall.name);
    if (tool) {
      const output = await tool.invoke(toolCall.args);
      toolOutputs.push({
        tool_call_id: toolCall.id,
        name: toolCall.name,
        content: output,
      });
    }
  }

  // In LangChain.js, tool outputs are typically ToolMessages
  // But for simplicity in this custom node, we can just return the outputs or format them as ToolMessages
  // Let's use the prebuilt ToolNode if possible, or manually create ToolMessages

  // To keep it simple and compatible with the graph, we'll return ToolMessages
  // We need to import ToolMessage
  const { ToolMessage } = await import("@langchain/core/messages");

  const toolMessages = toolOutputs.map(
    (output) =>
      new ToolMessage({
        tool_call_id: output.tool_call_id!,
        content: output.content,
        name: output.name,
      })
  );

  return { messages: toolMessages };
}

// Define the conditional edge
function shouldContinue(state: AgentState) {
  const { messages } = state;
  const lastMessage = messages[messages.length - 1];

  if (
    "tool_calls" in lastMessage &&
    lastMessage.tool_calls &&
    lastMessage.tool_calls.length > 0
  ) {
    return "tools";
  }
  return END;
}

// Build the graph
const workflow = new StateGraph<AgentState>({
  channels: {
    messages: {
      reducer: (a: BaseMessage[], b: BaseMessage[]) => a.concat(b),
      default: () => [],
    },
  },
})
  .addNode("agent", agentNode)
  .addNode("tools", toolNode)
  .addEdge(START, "agent")
  .addConditionalEdges("agent", shouldContinue, {
    tools: "tools",
    [END]: END,
  })
  .addEdge("tools", "agent");

// Compile the graph
export const app = workflow.compile({
  checkpointer: new MemorySaver(),
});
