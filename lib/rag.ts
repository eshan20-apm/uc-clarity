import knowledgeBase from "@/data/knowledge_base.json";
import type { CategoryId, RagChunk, ToolName } from "@/lib/types";

const CHUNKS: RagChunk[] = knowledgeBase.rag_chunks as RagChunk[];

const STOP_WORDS = new Set([
  "the",
  "is",
  "a",
  "an",
  "and",
  "or",
  "for",
  "to",
  "of",
  "in",
  "on",
  "with",
  "my",
  "me",
  "i",
  "it",
  "at",
  "this",
  "that",
  "are",
  "was",
]);

function tokenize(text: string): string[] {
  return text
    .toLowerCase()
    .replace(/[^a-z0-9₹]+/g, " ")
    .split(/\s+/)
    .filter((tok) => tok.length > 1 && !STOP_WORDS.has(tok));
}

// Precompute IDF across the small local corpus
const docTokensList = CHUNKS.map((chunk) =>
  tokenize(`${chunk.title} ${chunk.content} ${chunk.tags.join(" ")}`)
);

const idfMap = new Map<string, number>();
{
  const df = new Map<string, number>();
  for (const tokens of docTokensList) {
    const unique = new Set(tokens);
    for (const tok of unique) {
      df.set(tok, (df.get(tok) ?? 0) + 1);
    }
  }
  const N = CHUNKS.length;
  for (const [tok, count] of df.entries()) {
    idfMap.set(tok, Math.log((N + 1) / (count + 1)) + 1);
  }
}

export interface RetrievedChunk extends RagChunk {
  score: number;
}

export function retrieveRagChunks(params: {
  query: string;
  category?: CategoryId;
  workflowHint?: ToolName;
  topK?: number;
}): RetrievedChunk[] {
  const { query, category, workflowHint, topK = 3 } = params;
  const queryTokens = tokenize(query);

  const scored: RetrievedChunk[] = CHUNKS.map((chunk, idx) => {
    const docTokens = docTokensList[idx];
    const tf = new Map<string, number>();
    for (const tok of docTokens) {
      tf.set(tok, (tf.get(tok) ?? 0) + 1);
    }

    let tfidfScore = 0;
    for (const qTok of queryTokens) {
      const freq = tf.get(qTok) ?? 0;
      if (freq > 0) {
        const idf = idfMap.get(qTok) ?? 1;
        tfidfScore += (1 + Math.log(freq)) * idf;
      }
    }

    // Normalize TF-IDF contribution
    const normFactor = Math.max(1, Math.sqrt(docTokens.length));
    let score = tfidfScore / normFactor;

    // Exact tag matches
    const queryLower = query.toLowerCase();
    for (const tag of chunk.tags) {
      if (queryLower.includes(tag.toLowerCase())) {
        score += 0.25;
      }
    }

    // Metadata boosts
    if (category && chunk.category === category) {
      score += 0.35;
    }
    if (workflowHint && chunk.workflow === workflowHint) {
      score += 0.55;
    }

    return {
      ...chunk,
      score: Number(Math.min(0.99, score).toFixed(2)),
    };
  });

  return scored.sort((a, b) => b.score - a.score).slice(0, topK);
}

export function getHealthyUpkeepChunk(category: CategoryId): RagChunk {
  const exact = CHUNKS.find(
    (c) => c.category === category && c.workflow === "run_home_care_checkin" && Boolean(c.free_tip)
  );
  if (exact) return exact;
  const fallback = CHUNKS.find(
    (c) => c.workflow === "run_home_care_checkin" && Boolean(c.free_tip)
  );
  return fallback ?? CHUNKS[0];
}
