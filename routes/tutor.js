const express = require("express");
const router = express.Router();
const { authenticateToken } = require("../middleware/auth");
const { isConfigured, runTutor } = require("../services/aiTutor");

router.post("/", authenticateToken, async (req, res) => {
  if (!isConfigured()) {
    return res.status(503).json({
      message:
        "AI assistant is not configured. Set OPENAI_API_KEY on the server.",
      code: "AI_NOT_CONFIGURED",
    });
  }

  const {
    mode,
    lectureTitle,
    courseTitle,
    courseSubtitle,
    courseDescription,
    description,
    transcript,
    message,
    difficulty,
    history,
  } = req.body || {};

  if (!mode || !["notes", "quiz", "chat"].includes(mode)) {
    return res.status(400).json({
      message: 'Invalid or missing "mode" (use notes, quiz, or chat).',
    });
  }

  try {
    const text = await runTutor(mode, {
      lectureTitle,
      courseTitle,
      courseSubtitle,
      courseDescription,
      description,
      transcript,
      message,
      difficulty,
      history,
    });
    return res.json({ content: text, mode });
  } catch (err) {
    if (err.code === "VALIDATION") {
      return res.status(400).json({ message: err.message });
    }
    console.error("tutor error:", err.message || err);
    return res.status(500).json({
      message: err.message || "AI request failed",
      code: err.code,
    });
  }
});

module.exports = router;
