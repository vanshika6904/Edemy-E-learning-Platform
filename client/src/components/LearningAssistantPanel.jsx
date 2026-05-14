import React, { useState } from "react";
import api from "../utils/axiosConfig";

const tabs = [
  { id: "notes", label: "Notes" },
  { id: "quiz", label: "Quiz" },
  { id: "chat", label: "Ask" },
];

const LearningAssistantPanel = ({
  courseTitle,
  lectureTitle,
  lectureDescription,
  isLoggedIn,
}) => {
  const [activeTab, setActiveTab] = useState("notes");
  const [transcript, setTranscript] = useState("");
  const [chatInput, setChatInput] = useState("");
  const [difficulty, setDifficulty] = useState("moderate");
  const [output, setOutput] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  const basePayload = () => ({
    courseTitle: courseTitle || "",
    lectureTitle: lectureTitle || "",
    description: lectureDescription || "",
    transcript: transcript.trim() || undefined,
  });

  const callTutor = async (mode, extra = {}) => {
    setError("");
    setOutput("");
    setLoading(true);
    try {
      const { data } = await api.post("/tutor", {
        mode,
        ...basePayload(),
        ...extra,
      });
      setOutput(data.content || "");
    } catch (err) {
      const msg =
        err.response?.data?.message ||
        err.message ||
        "Something went wrong. Try again.";
      setError(msg);
    } finally {
      setLoading(false);
    }
  };

  if (!isLoggedIn) {
    return (
      <div className="mt-6 p-4 rounded-lg border border-amber-200 bg-amber-50 text-amber-900 text-sm">
        <strong className="font-semibold">Learning assistant</strong> — log in
        to generate notes, quizzes, and ask questions about this lecture.
      </div>
    );
  }

  return (
    <div className="mt-6 border border-gray-200 rounded-xl overflow-hidden bg-gradient-to-b from-slate-50 to-white">
      <div className="px-4 py-3 border-b border-gray-200 bg-white flex flex-wrap items-center justify-between gap-2">
        <h3 className="font-semibold text-gray-900">Learning assistant</h3>
        <div className="flex rounded-lg bg-gray-100 p-0.5">
          {tabs.map((t) => (
            <button
              key={t.id}
              type="button"
              onClick={() => setActiveTab(t.id)}
              className={`px-3 py-1.5 text-sm font-medium rounded-md transition-colors ${
                activeTab === t.id
                  ? "bg-white text-blue-700 shadow-sm"
                  : "text-gray-600 hover:text-gray-900"
              }`}
            >
              {t.label}
            </button>
          ))}
        </div>
      </div>

      <div className="p-4 space-y-4">
        <div>
          <label className="block text-xs font-medium text-gray-500 mb-1">
            Transcript or extra context (optional)
          </label>
          <textarea
            value={transcript}
            onChange={(e) => setTranscript(e.target.value)}
            rows={3}
            placeholder="Paste lecture transcript or key points here for richer notes and quizzes. If empty, the assistant uses the lecture title and description only."
            className="w-full text-sm border border-gray-300 rounded-lg px-3 py-2 focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
          />
        </div>

        {activeTab === "quiz" && (
          <div className="flex flex-wrap items-center gap-2">
            <span className="text-sm text-gray-600">Difficulty:</span>
            <select
              value={difficulty}
              onChange={(e) => setDifficulty(e.target.value)}
              className="text-sm border border-gray-300 rounded-lg px-2 py-1.5"
            >
              <option value="easy">Easy</option>
              <option value="moderate">Moderate</option>
              <option value="hard">Hard</option>
            </select>
          </div>
        )}

        {activeTab === "chat" && (
          <div>
            <label className="block text-xs font-medium text-gray-500 mb-1">
              Your question
            </label>
            <textarea
              value={chatInput}
              onChange={(e) => setChatInput(e.target.value)}
              rows={2}
              placeholder='e.g. "Explain load balancing in simple terms"'
              className="w-full text-sm border border-gray-300 rounded-lg px-3 py-2 focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
            />
          </div>
        )}

        <div className="flex flex-wrap gap-2">
          {activeTab === "notes" && (
            <button
              type="button"
              disabled={loading}
              onClick={() => callTutor("notes")}
              className="inline-flex items-center px-4 py-2 rounded-lg bg-blue-600 text-white text-sm font-medium hover:bg-blue-700 disabled:opacity-50"
            >
              {loading ? "Generating…" : "Generate notes"}
            </button>
          )}
          {activeTab === "quiz" && (
            <button
              type="button"
              disabled={loading}
              onClick={() => callTutor("quiz", { difficulty })}
              className="inline-flex items-center px-4 py-2 rounded-lg bg-blue-600 text-white text-sm font-medium hover:bg-blue-700 disabled:opacity-50"
            >
              {loading ? "Generating…" : "Generate quiz"}
            </button>
          )}
          {activeTab === "chat" && (
            <button
              type="button"
              disabled={loading || !chatInput.trim()}
              onClick={() => callTutor("chat", { message: chatInput })}
              className="inline-flex items-center px-4 py-2 rounded-lg bg-blue-600 text-white text-sm font-medium hover:bg-blue-700 disabled:opacity-50"
            >
              {loading ? "Thinking…" : "Ask"}
            </button>
          )}
        </div>

        {error && (
          <div className="text-sm text-red-700 bg-red-50 border border-red-200 rounded-lg px-3 py-2">
            {error}
          </div>
        )}

        {output && (
          <div>
            <h4 className="text-sm font-semibold text-gray-800 mb-2">Result</h4>
            <div className="max-h-80 overflow-y-auto rounded-lg border border-gray-200 bg-white p-4 text-sm text-gray-800 whitespace-pre-wrap leading-relaxed">
              {output}
            </div>
          </div>
        )}
      </div>
    </div>
  );
};

export default LearningAssistantPanel;
