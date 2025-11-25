"use client";

import { useState } from "react";
import { runAgent } from "./actions";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Loader2 } from "lucide-react";

export default function Home() {
  const [transcript, setTranscript] = useState("");
  const [results, setResults] = useState<any[]>([]);
  const [loading, setLoading] = useState(false);

  const handleSubmit = async () => {
    if (!transcript) return;
    setLoading(true);
    setResults([]);
    try {
      const agentResults = await runAgent(transcript);
      setResults(agentResults);
    } catch (error) {
      console.error("Error running agent:", error);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="container mx-auto p-4 max-w-4xl">
      <h1 className="text-3xl font-bold mb-6">Claim Verifier Agent</h1>

      <Card className="mb-6">
        <CardHeader>
          <CardTitle>Input Transcript</CardTitle>
        </CardHeader>
        <CardContent>
          <Textarea
            placeholder="Paste YouTube transcript here..."
            value={transcript}
            onChange={(e) => setTranscript(e.target.value)}
            className="min-h-[200px] mb-4"
          />
          <Button onClick={handleSubmit} disabled={loading}>
            {loading ? (
              <>
                <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                Verifying...
              </>
            ) : (
              "Verify Claims"
            )}
          </Button>
        </CardContent>
      </Card>

      {results.length > 0 && (
        <div className="space-y-4">
          <h2 className="text-2xl font-semibold">Results</h2>
          {results.map((result, index) => (
            <Card key={index}>
              <CardHeader>
                <CardTitle className="text-lg capitalize">
                  {result.node}
                </CardTitle>
              </CardHeader>
              <CardContent>
                <pre className="whitespace-pre-wrap bg-slate-100 p-4 rounded-md overflow-x-auto text-sm">
                  {JSON.stringify(result.output, null, 2)}
                </pre>
              </CardContent>
            </Card>
          ))}
        </div>
      )}
    </div>
  );
}
