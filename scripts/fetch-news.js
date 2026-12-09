// Fetches NBA/WNBA deal-related headlines from Perigon and writes data/news.json
const fs = require("fs");
const path = require("path");

const API_KEY = process.env.PERIGON_API_KEY;
if (!API_KEY) {
  console.error("Missing PERIGON_API_KEY secret.");
  process.exit(1);
}

// Query Perigon for sports business / deal news
const QUERY = encodeURIComponent(
  '(NBA OR WNBA) AND (deal OR contract OR sponsorship OR valuation OR "media rights" OR extension OR signing)'
);

const URL =
  `https://api.goperigon.com/v1/all?apiKey=${API_KEY}` +
  `&q=${QUERY}` +
  `&category=Sports` +
  `&language=en` +
  `&sortBy=date` +
  `&size=30`;

// Basic keyword tagging so the front-end can split NBA vs WNBA
function detectLeague(text) {
  const t = text.toLowerCase();
  const hasWnba = t.includes("wnba") || t.includes("w.n.b.a");
  const hasNba = /\bnba\b/.test(t) || t.includes("n.b.a");
  if (hasWnba && !hasNba) return "wnba";
  if (hasNba && !hasWnba) return "nba";
  if (hasWnba && hasNba) return "both";
  return "other";
}

async function main() {
  console.log("Fetching Perigon news…");
  const res = await fetch(URL);
  if (!res.ok) {
    console.error("Perigon error:", res.status, await res.text());
    process.exit(1);
  }
  const json = await res.json();
  const articles = Array.isArray(json.articles) ? json.articles : [];

  const cleaned = articles
    .map((a) => {
      const title = a.title || "";
      const desc = a.description || a.summary || "";
      const text = `${title} ${desc}`;
      const league = detectLeague(text);
      return {
        title,
        description: desc.slice(0, 240),
        url: a.url,
        source: a.source?.name || a.source?.domain || "Unknown",
        publishedAt: a.pubDate || a.publishedAt || null,
        league,
        image: a.imageUrl || null,
      };
    })
    .filter((a) => a.title && a.url && (a.league === "nba" || a.league === "wnba" || a.league === "both"));

  const out = {
    updatedAt: new Date().toISOString(),
    count: cleaned.length,
    articles: cleaned,
  };

  const outPath = path.join(__dirname, "..", "data", "news.json");
  fs.writeFileSync(outPath, JSON.stringify(out, null, 2));
  console.log(`Wrote ${cleaned.length} articles to ${outPath}`);
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
