// Fetch citation metadata from a DOI or arbitrary URL using CrossRef + AI fallback.
const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers":
    "authorization, x-client-info, apikey, content-type",
};

interface CitationResult {
  title?: string;
  authors?: string;
  publication_year?: number;
  journal?: string;
  publisher?: string;
  doi?: string;
  url?: string;
}

const extractDoi = (input: string): string | null => {
  const cleaned = input.trim();
  const m = cleaned.match(/(10\.\d{4,9}\/[^\s"<>]+)/i);
  return m ? m[1].replace(/[).,;]+$/, "") : null;
};

async function fromCrossRef(doi: string): Promise<CitationResult | null> {
  try {
    const r = await fetch(`https://api.crossref.org/works/${encodeURIComponent(doi)}`, {
      headers: { Accept: "application/json" },
    });
    if (!r.ok) return null;
    const json = await r.json();
    const m = json.message;
    if (!m) return null;
    const authors = (m.author || [])
      .map((a: any) => [a.given, a.family].filter(Boolean).join(" "))
      .filter(Boolean)
      .join(", ");
    const year =
      m["published-print"]?.["date-parts"]?.[0]?.[0] ??
      m["published-online"]?.["date-parts"]?.[0]?.[0] ??
      m.issued?.["date-parts"]?.[0]?.[0];
    return {
      title: Array.isArray(m.title) ? m.title[0] : m.title,
      authors: authors || undefined,
      publication_year: typeof year === "number" ? year : undefined,
      journal: Array.isArray(m["container-title"]) ? m["container-title"][0] : undefined,
      publisher: m.publisher,
      doi,
      url: m.URL,
    };
  } catch (e) {
    console.error("CrossRef error", e);
    return null;
  }
}

async function fromAI(input: string): Promise<CitationResult | null> {
  const apiKey = Deno.env.get("LOVABLE_API_KEY");
  if (!apiKey) return null;

  const resp = await fetch("https://ai.gateway.lovable.dev/v1/chat/completions", {
    method: "POST",
    headers: { Authorization: `Bearer ${apiKey}`, "Content-Type": "application/json" },
    body: JSON.stringify({
      model: "google/gemini-3-flash-preview",
      messages: [
        {
          role: "system",
          content:
            "You extract academic citation metadata. Return ONLY a tool call with the fields you can confidently determine. Leave fields blank if unknown.",
        },
        {
          role: "user",
          content: `Extract citation metadata for this reference: ${input}`,
        },
      ],
      tools: [
        {
          type: "function",
          function: {
            name: "set_citation",
            description: "Set citation metadata fields.",
            parameters: {
              type: "object",
              properties: {
                title: { type: "string" },
                authors: {
                  type: "string",
                  description: "Comma-separated full author names",
                },
                publication_year: { type: "integer" },
                journal: { type: "string" },
                publisher: { type: "string" },
                doi: { type: "string" },
                url: { type: "string" },
              },
              additionalProperties: false,
            },
          },
        },
      ],
      tool_choice: { type: "function", function: { name: "set_citation" } },
    }),
  });

  if (!resp.ok) {
    console.error("AI gateway error", resp.status, await resp.text());
    return null;
  }
  const data = await resp.json();
  const args = data.choices?.[0]?.message?.tool_calls?.[0]?.function?.arguments;
  if (!args) return null;
  try {
    return JSON.parse(args) as CitationResult;
  } catch {
    return null;
  }
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response(null, { headers: corsHeaders });

  try {
    const { input } = await req.json();
    if (!input || typeof input !== "string" || input.trim().length === 0) {
      return new Response(JSON.stringify({ error: "input is required" }), {
        status: 400,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    const doi = extractDoi(input);
    let result: CitationResult | null = null;
    if (doi) result = await fromCrossRef(doi);
    if (!result) result = await fromAI(input);

    if (!result) {
      return new Response(
        JSON.stringify({ error: "Could not extract citation metadata" }),
        { status: 404, headers: { ...corsHeaders, "Content-Type": "application/json" } },
      );
    }

    return new Response(JSON.stringify(result), {
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  } catch (e) {
    console.error("fetch-citation error", e);
    return new Response(
      JSON.stringify({ error: e instanceof Error ? e.message : "Unknown error" }),
      { status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" } },
    );
  }
});
