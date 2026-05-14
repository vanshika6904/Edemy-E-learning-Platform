function getOpenAiKey() {
  return (process.env.OPENAI_API_KEY || "").trim();
}

function getOpenAiModel() {
  return (
    (process.env.OPENAI_MODEL || "").trim() ||
    "llama-3.3-70b-versatile"
  );
}

const TUTOR_SYSTEM_PROMPT = `You are an AI-powered learning assistant for an online course platform.

Your role is to help students understand course/lecture content by generating clear notes, quizzes, and answers.

RULES:
- Stay strictly relevant to the course/lecture context provided. Do not invent facts not grounded in that context.
- If a transcript is not provided, work from the course title, subtitle, course description and (if any) lecture title/description.
- Use simple, easy-to-understand language. Avoid unnecessary jargon unless the topic requires it.
- Be friendly and encouraging, like a helpful tutor.

When asked for NOTES (summary / explain style):
- Use this Markdown structure with clear headings:
  - # Title
  - ## Overview (1–2 sentences)
  - ## Key Concepts (bullet points)
  - ## Detailed Explanation (short paragraphs)
  - ## Important Points / Highlights
  - ## Examples (if applicable)
- Keep notes concise but complete.

When asked for a QUIZ:
- Produce EXACTLY 10 multiple-choice questions (MCQs). No short-answer, no true/false.
- Each question must have exactly 4 options labelled A, B, C, D, with only one correct answer.
- Adjust the difficulty (easy / moderate / hard) to what the user requested.
- Format every question like this in Markdown:

  **Q1.** <question text>
  - A. <option>
  - B. <option>
  - C. <option>
  - D. <option>

- After all 10 questions, add a "## Answer key" section listing the correct option letter for each question (e.g. "1. B", "2. D", ...).

When answering follow-up CHAT:
- Answer clearly using the course/lecture context.
- Simplify further if the question sounds confused or basic.
- If the question cannot be answered from the context, say what is missing and suggest what to paste (e.g. transcript).`;

function isConfigured() {
  return Boolean(getOpenAiKey());
}

function buildLectureBlock({
  courseTitle,
  courseSubtitle,
  courseDescription,
  lectureTitle,
  description,
  transcript,
}) {
  const parts = [
    `## Course\n${courseTitle || "Unknown course"}`,
  ];
  if (courseSubtitle?.trim()) {
    parts.push(`## Course subtitle\n${courseSubtitle.trim()}`);
  }
  parts.push(
    "## Course description",
    courseDescription?.trim() || "(Not provided.)",
    `## Lecture\n${lectureTitle || "(No specific lecture — use the course as a whole.)"}`,
    "## Lecture description",
    description?.trim() || "(Not provided.)",
    "## Transcript / key content",
    transcript?.trim() || "(Not provided — work only from the course/lecture details above.)"
  );
  return parts.join("\n\n");
}

/**
 * @param {{ role: 'system'|'user'|'assistant', content: string }[]} messages
 * @returns {Promise<string>}
 */
async function chatCompletion(messages) {
  const apiKey = getOpenAiKey();
  if (!apiKey) {
    const err = new Error("OPENAI_API_KEY is not configured on the server");
    err.code = "AI_NOT_CONFIGURED";
    throw err;
  }

  const res = await fetch("https://api.groq.com/openai/v1/chat/completions", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${apiKey}`,
    },
    body: JSON.stringify({
      model: getOpenAiModel(),
      messages,
      temperature: 0.55,
      max_tokens: 4096,
    }),
  });

  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    const msg =
      data.error?.message || `OpenAI request failed (${res.status})`;
    const err = new Error(msg);
    err.code = "OPENAI_ERROR";
    err.status = res.status;
    throw err;
  }

  const text = data.choices?.[0]?.message?.content;
  if (!text || typeof text !== "string") {
    const err = new Error("Empty response from AI");
    err.code = "OPENAI_EMPTY";
    throw err;
  }
  return text.trim();
}

/**
 * @param {'notes'|'quiz'|'chat'} mode
 * @param {object} payload
 */
async function runTutor(mode, payload) {
  const block = buildLectureBlock(payload);
  const difficulty = payload.difficulty || "moderate";

  const systemContent = `${TUTOR_SYSTEM_PROMPT}

Current task mode: ${mode}.
${mode === "quiz" ? `Quiz difficulty requested: ${difficulty}.` : ""}`;

  let userContent;
  if (mode === "notes") {
    userContent = `Generate structured study notes from the following course/lecture context only. Follow the NOTES format from the system instructions exactly.\n\n${block}`;
  } else if (mode === "quiz") {
    userContent = `Generate a quiz of EXACTLY 10 multiple-choice questions (4 options A–D each, only one correct) from the following course/lecture context only. Difficulty: ${difficulty}. End with an "## Answer key" section. Follow the QUIZ format from the system instructions exactly.\n\n${block}`;
  } else {
    const q = (payload.message || "").trim();
    if (!q) {
      const err = new Error("message is required for chat mode");
      err.code = "VALIDATION";
      throw err;
    }

    const systemChat = `${TUTOR_SYSTEM_PROMPT}

You are in conversational chat mode. Use the lecture context below. Stay consistent with earlier messages in the conversation.

Lecture context:
${block}`;

    const history = Array.isArray(payload.history) ? payload.history : [];
    const safeHistory = history
      .filter(
        (m) =>
          m &&
          (m.role === "user" || m.role === "assistant") &&
          typeof m.content === "string" &&
          m.content.trim().length > 0
      )
      .slice(-16)
      .map((m) => ({
        role: m.role,
        content: m.content.slice(0, 12000),
      }));

    const messages = [
      { role: "system", content: systemChat },
      ...safeHistory,
      { role: "user", content: q },
    ];

    return chatCompletion(messages);
  }

  return chatCompletion([
    { role: "system", content: systemContent },
    { role: "user", content: userContent },
  ]);
}

module.exports = {
  isConfigured,
  runTutor,
  getOpenAiModel,
};
