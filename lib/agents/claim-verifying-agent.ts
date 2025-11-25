import { ChatGoogleGenerativeAI } from "@langchain/google-genai";
import { TavilySearchResults } from "@langchain/community/tools/tavily_search";
import { HumanMessage, SystemMessage } from "@langchain/core/messages";

const model = new ChatGoogleGenerativeAI({
  modelName: "gemini-1.5-flash",
  maxOutputTokens: 2048,
  apiKey: process.env.GEMINI_API_KEY,
});

const tavilyTool = new TavilySearchResults({
  apiKey: process.env.TAVILY_API_KEY,
  maxResults: 3,
});

export async function claimVerifyingAgent(transcript: string) {
  // 1. Extract claims using Gemini
  const extractionPrompt = `
    You are a claim extraction expert. 
    Analyze the following YouTube transcript and extract the key claims made.
    Return the claims as a numbered list.
    
    Transcript:
    ${transcript}
  `;

  const extractionResult = await model.invoke([
    new SystemMessage(
      "You are a helpful assistant that extracts claims from text."
    ),
    new HumanMessage(extractionPrompt),
  ]);

  const claimsText = extractionResult.content as string;
  const claims = claimsText
    .split("\n")
    .filter((line) => line.trim().length > 0);

  // 2. Verify claims using Tavily
  const verificationResults = [];

  for (const claim of claims) {
    // Simple heuristic to skip non-claim lines (e.g. empty or short)
    if (claim.length < 10) continue;

    const searchResult = await tavilyTool.invoke(claim);

    // 3. Verify the claim based on search results using Gemini
    const verificationPrompt = `
      You are a fact-checking expert.
      Verify the following claim based on the provided search results.
      
      Claim: ${claim}
      
      Search Results:
      ${JSON.stringify(searchResult)}
      
      Provide a verdict (True/False/Unverified) and a brief explanation.
    `;

    const verification = await model.invoke([
      new SystemMessage("You are a helpful assistant that verifies claims."),
      new HumanMessage(verificationPrompt),
    ]);

    verificationResults.push({
      claim,
      verification: verification.content,
      sources: searchResult,
    });
  }

  return verificationResults;
}
