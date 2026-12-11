const exampleBrief = [
  "Identify the AI model and explain what the model does.",
  "Describe a specific test and its result.",
  "Name the project contributors and their roles.",
  "Explain whether the app works offline."
].join("\n");

const exampleDraft = [
  "TrailTag helps student hikers catalog photos from campus walks. The AI model is MobileNet, which classifies photos of campus wildlife and landmarks.",
  "In a test of twelve hand-labeled pictures, the classifier picked the expected category for ten.",
  "Morgan designed the interface. Riley built the image classifier."
].join("\n\n");

const sdk = "https://cdn.jsdelivr.net/npm/@mediapipe/tasks-text@1.3.0";
const modelUrl = "https://storage.googleapis.com/mediapipe-tasks/text_embedder/universal_sentence_encoder.tflite";
const matchThreshold = 0.72;
const commonWords = new Set("a an and are as at be by does for from give how in is it of on or provide that the their to what whether with works".split(" "));
const form = document.querySelector("#review-form");
const brief = document.querySelector("#brief");
const draft = document.querySelector("#draft");
const analyze = document.querySelector("#analyze");
const status = document.querySelector("#status");
const count = document.querySelector("#report-count");
const results = document.querySelector("#results");
const empty = results.firstElementChild.cloneNode(true);
let engine;

async function getEngine() {
  if (!engine) {
    engine = (async () => {
      const { FilesetResolver, TextEmbedder } = await import(sdk + "/text_bundle.mjs");
      const files = await FilesetResolver.forTextTasks(sdk + "/wasm");
      const embedder = await TextEmbedder.createFromOptions(files, {
        baseOptions: { modelAssetPath: modelUrl }
      });
      return {
        embed: (value) => embedder.embed(value).embeddings[0],
        similarity: (first, second) => TextEmbedder.cosineSimilarity(first, second)
      };
    })().catch((error) => {
      engine = undefined;
      throw error;
    });
  }
  return engine;
}

function passages(value) {
  const segmenter = new Intl.Segmenter("en", { granularity: "sentence" });
  const candidates = new Map();
  function addPassage(raw, offset) {
    const passage = raw.trim();
    if (!passage || candidates.has(passage)) return;
    const start = offset + raw.length - raw.trimStart().length;
    candidates.set(passage, { passage, start, end: start + passage.length });
  }

  for (const line of value.matchAll(/[^\n]+/g)) {
    const raw = line[0];
    if (raw.trim().length <= 480) addPassage(raw, line.index);
    for (const { segment, index } of segmenter.segment(raw)) {
      addPassage(segment, line.index + index);
    }
  }
  return [...candidates.values()];
}

function terms(value) {
  const words = value.toLowerCase().match(/[a-z0-9]+/g) ?? [];
  return new Set(words.filter((word) => !commonWords.has(word)));
}

function termOverlap(query, passage) {
  if (query.size === 0) return 0;
  return [...query].filter((word) => passage.has(word)).length / query.size;
}

function render(reviews) {
  const cards = reviews.map(({ requirement, passage, score, start, end }) => {
    const card = document.createElement("article");
    card.className = "result";
    const header = document.createElement("div");
    header.className = "result-header";
    const title = document.createElement("h3");
    title.textContent = requirement;
    const badge = document.createElement("span");
    const strong = score >= matchThreshold;
    badge.className = strong ? "badge" : "badge weak";
    badge.textContent = strong ? "Possible evidence" : "Needs review";
    header.append(title, badge);
    const quote = document.createElement("blockquote");
    quote.textContent = passage;
    const detail = document.createElement("small");
    detail.className = "score";
    detail.textContent = "Closest passage · match score " + score.toFixed(2);
    const show = document.createElement("button");
    show.className = "show-passage";
    show.type = "button";
    show.textContent = "Show in draft ↗";
    show.setAttribute("aria-label", "Show in draft: " + requirement);
    show.addEventListener("click", () => {
      draft.focus();
      draft.setSelectionRange(start, end);
      status.textContent = "Selected the closest passage in your draft. Check it for proof.";
    });
    const controls = document.createElement("div");
    controls.className = "result-controls";
    controls.append(detail, show);
    card.append(header, quote, controls);
    return card;
  });
  results.replaceChildren(...cards);
  const matches = reviews.filter(({ score }) => score >= matchThreshold).length;
  count.textContent = matches + " of " + reviews.length + " with possible evidence";
}

function clearResults(message) {
  results.replaceChildren(empty.cloneNode(true));
  count.textContent = "";
  status.textContent = message;
}

document.querySelector("#example").addEventListener("click", () => {
  brief.value = exampleBrief;
  draft.value = exampleDraft;
  clearResults("Example loaded. Select Find evidence to run the model.");
});

for (const field of [brief, draft]) {
  field.addEventListener("input", () => clearResults("Draft ready for review."));
}

form.addEventListener("submit", async (event) => {
  event.preventDefault();
  const requirements = brief.value.split(/\n+/).map((line) => line.trim().replace(/^(?:[-*•]|\d+[.)])\s+/, "")).filter(Boolean);
  const chunks = passages(draft.value);
  if (!requirements.length || !chunks.length) {
    clearResults("Enter at least one requirement and a draft.");
    return;
  }
  if (requirements.length > 20) {
    clearResults("Use 20 requirements or fewer.");
    return;
  }

  const originalBrief = brief.value;
  const originalDraft = draft.value;
  analyze.disabled = true;
  clearResults("Preparing the on-device model…");
  try {
    const { embed, similarity } = await getEngine();
    if (brief.value !== originalBrief || draft.value !== originalDraft) return;
    status.textContent = "Comparing passages…";
    await new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(resolve)));
    if (brief.value !== originalBrief || draft.value !== originalDraft) return;

    const vectors = chunks.map((chunk) => ({
      ...chunk, embedding: embed(chunk.passage), words: terms(chunk.passage)
    }));
    const reviews = requirements.map((requirement) => {
      const query = embed(requirement);
      const queryWords = terms(requirement);
      let best = { score: -Infinity };
      for (const { passage, start, end, embedding, words } of vectors) {
        const score = 0.85 * similarity(query, embedding) + 0.15 * termOverlap(queryWords, words);
        if (score > best.score) best = { score, passage, start, end };
      }
      return { requirement, ...best };
    });
    render(reviews);
    status.textContent = "A match is a lead. Check each passage for actual proof.";
  } catch (error) {
    console.error("Briefcheck analysis failed", error);
    if (brief.value === originalBrief && draft.value === originalDraft) {
      clearResults("Analysis failed. Check your connection or browser and try again.");
    }
  } finally {
    analyze.disabled = false;
  }
});
