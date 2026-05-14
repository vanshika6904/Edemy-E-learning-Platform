import React, { useEffect, useRef, useState } from "react";
import api from "../utils/axiosConfig";
import { useAuth } from "../context/AuthContext";
import { useChatbotContext } from "../context/ChatbotContext";
import { useModal } from "../context/ModalContext";

function RobotFabIcon({ className }) {
  return (
    <svg
      className={className}
      viewBox="0 0 56 56"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      aria-hidden
    >
      <defs>
        <linearGradient id="fabGrad" x1="0" y1="0" x2="56" y2="56">
          <stop stopColor="#38BDF8" />
          <stop offset="1" stopColor="#2563EB" />
        </linearGradient>
      </defs>
      <circle cx="28" cy="28" r="26" fill="url(#fabGrad)" />
      <ellipse cx="28" cy="26" rx="14" ry="13" fill="#E0F2FE" />
      <circle cx="23" cy="24" r="2.5" fill="#0C4A6E" />
      <circle cx="33" cy="24" r="2.5" fill="#0C4A6E" />
      <path
        d="M22 31c2 3 10 3 12 0"
        stroke="#0C4A6E"
        strokeWidth="1.8"
        strokeLinecap="round"
        fill="none"
      />
      <rect
        x="18"
        y="6"
        width="20"
        height="8"
        rx="2.5"
        fill="#7DD3FC"
        opacity="0.95"
      />
      <circle cx="23" cy="10" r="1.2" fill="white" />
      <circle cx="28" cy="10" r="1.2" fill="white" />
      <circle cx="33" cy="10" r="1.2" fill="white" />
      <rect
        x="20"
        y="38"
        width="16"
        height="10"
        rx="2"
        fill="#F8FAFC"
        stroke="#BAE6FD"
        strokeWidth="1"
      />
    </svg>
  );
}

const tabs = [
  { id: "chat", label: "Chat" },
  { id: "notes", label: "Notes" },
  { id: "quiz", label: "Quiz" },
];

export default function ChatbotWidget() {
  const { user } = useAuth();
  const { openSignInModal } = useModal();
  const {
    courseTitle,
    courseSubtitle,
    courseDescription,
    lectureTitle,
    lectureDescription,
  } = useChatbotContext();

  const [open, setOpen] = useState(false);
  const [activeTab, setActiveTab] = useState("chat");
  const [messages, setMessages] = useState([]);
  const [input, setInput] = useState("");
  const [transcript, setTranscript] = useState("");
  const [difficulty, setDifficulty] = useState("moderate");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  const [notesContent, setNotesContent] = useState("");
  const [quizContent, setQuizContent] = useState("");
  // Track which (course + lecture) the cached notes/quiz belong to so we
  // automatically refresh them when the user navigates somewhere else.
  const [cachedKey, setCachedKey] = useState("");

  const scrollRef = useRef(null);

  const isLoggedIn = Boolean(user);
  const hasCourseContext = Boolean(courseTitle);
  const contextKey = `${courseTitle}::${lectureTitle}`;

  const contextPayload = () => ({
    courseTitle: courseTitle || "",
    courseSubtitle: courseSubtitle || "",
    courseDescription: courseDescription || "",
    lectureTitle: lectureTitle || "",
    description: lectureDescription || "",
    transcript: transcript.trim() || undefined,
  });

  useEffect(() => {
    if (open && activeTab === "chat" && scrollRef.current) {
      scrollRef.current.scrollTop = scrollRef.current.scrollHeight;
    }
  }, [messages, open, loading, activeTab]);

  // Invalidate cached notes / quiz when the user moves to a different course
  // or opens a different lecture.
  useEffect(() => {
    if (cachedKey !== contextKey) {
      setNotesContent("");
      setQuizContent("");
      setError("");
      setCachedKey(contextKey);
    }
  }, [contextKey, cachedKey]);

  const sendChat = async () => {
    const text = input.trim();
    if (!text || loading) return;
    setError("");
    setInput("");
    const history = messages.map(({ role, content }) => ({ role, content }));
    setMessages((m) => [...m, { role: "user", content: text }]);
    setLoading(true);
    try {
      const { data } = await api.post("/tutor", {
        mode: "chat",
        message: text,
        history,
        ...contextPayload(),
      });
      const reply = data.content || "";
      setMessages((m) => [...m, { role: "assistant", content: reply }]);
    } catch (err) {
      const msg =
        err.response?.data?.message ||
        err.message ||
        "Request failed. Try again.";
      setError(msg);
      setMessages((m) => m.slice(0, -1));
    } finally {
      setLoading(false);
    }
  };

  const generateNotes = async () => {
    if (loading || !hasCourseContext) return;
    setError("");
    setLoading(true);
    try {
      const { data } = await api.post("/tutor", {
        mode: "notes",
        ...contextPayload(),
      });
      setNotesContent(data.content || "");
    } catch (err) {
      setError(
        err.response?.data?.message || err.message || "Could not generate notes."
      );
    } finally {
      setLoading(false);
    }
  };

  const generateQuiz = async () => {
    if (loading || !hasCourseContext) return;
    setError("");
    setLoading(true);
    try {
      const { data } = await api.post("/tutor", {
        mode: "quiz",
        difficulty,
        ...contextPayload(),
      });
      setQuizContent(data.content || "");
    } catch (err) {
      setError(
        err.response?.data?.message || err.message || "Could not generate quiz."
      );
    } finally {
      setLoading(false);
    }
  };

  // Auto-generate notes / quiz the first time the user opens those tabs for a
  // given course (or lecture). Re-running is still possible via the
  // "Regenerate" button.
  useEffect(() => {
    if (!open || !isLoggedIn || !hasCourseContext || loading) return;
    if (activeTab === "notes" && !notesContent) {
      generateNotes();
    } else if (activeTab === "quiz" && !quizContent) {
      generateQuiz();
    }
  }, [open, activeTab, isLoggedIn, hasCourseContext, contextKey]);

  const handleKeyDown = (e) => {
    if (e.key === "Enter" && !e.shiftKey) {
      e.preventDefault();
      sendChat();
    }
  };

  return (
    <>
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        className={`fixed bottom-5 right-5 z-[100] flex h-14 w-14 items-center justify-center rounded-full shadow-lg ring-2 ring-white/80 transition hover:scale-105 focus:outline-none focus:ring-2 focus:ring-sky-400 focus:ring-offset-2 md:bottom-8 md:right-8 md:h-16 md:w-16 ${
          open ? "scale-95 opacity-90" : ""
        }`}
        aria-label={open ? "Close tutor chat" : "Open tutor chat"}
        aria-expanded={open}
      >
        <RobotFabIcon className="h-full w-full" />
      </button>

      {open && (
        <div
          className="fixed bottom-[4.5rem] right-5 z-[100] flex w-[min(100vw-1.5rem,400px)] max-h-[min(620px,calc(100vh-6rem))] flex-col overflow-hidden rounded-2xl border border-sky-200 bg-white shadow-2xl md:bottom-[5.5rem] md:right-8"
          role="dialog"
          aria-label="Edemy learning tutor"
        >
          <header className="flex shrink-0 items-center justify-between bg-gradient-to-r from-sky-500 to-blue-600 px-4 py-3 text-white">
            <div>
              <h2 className="text-sm font-semibold tracking-tight md:text-base">
                Edemy Tutor
              </h2>
              <p className="text-xs text-sky-100 opacity-95">
                Notes, quizzes &amp; answers
              </p>
            </div>
            <button
              type="button"
              onClick={() => setOpen(false)}
              className="rounded-lg p-1.5 hover:bg-white/15 focus:outline-none focus:ring-2 focus:ring-white/60"
              aria-label="Close"
            >
              <svg
                className="h-5 w-5"
                fill="none"
                stroke="currentColor"
                viewBox="0 0 24 24"
              >
                <path
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  strokeWidth={2}
                  d="M6 18L18 6M6 6l12 12"
                />
              </svg>
            </button>
          </header>

          {!isLoggedIn ? (
            <div className="flex flex-1 flex-col items-center justify-center gap-3 p-6 text-center text-sm text-gray-600">
              <p>Log in to chat with your learning tutor.</p>
              <button
                type="button"
                onClick={() => {
                  openSignInModal();
                  setOpen(false);
                }}
                className="rounded-lg bg-sky-600 px-4 py-2 font-medium text-white hover:bg-sky-700"
              >
                Sign in
              </button>
            </div>
          ) : (
            <>
              {(courseTitle || lectureTitle) && (
                <div className="shrink-0 border-b border-sky-100 bg-sky-50/80 px-3 py-2 text-xs text-sky-900">
                  {courseTitle && (
                    <div>
                      <span className="font-medium">Course:</span> {courseTitle}
                    </div>
                  )}
                  {lectureTitle && (
                    <div className="mt-0.5">
                      <span className="font-medium">Lecture:</span>{" "}
                      {lectureTitle}
                    </div>
                  )}
                </div>
              )}

              <div className="flex shrink-0 gap-0.5 border-b border-gray-100 bg-gray-50 px-2 py-2">
                {tabs.map((t) => (
                  <button
                    key={t.id}
                    type="button"
                    onClick={() => setActiveTab(t.id)}
                    className={`flex-1 rounded-lg py-2 text-xs font-medium transition md:text-sm ${
                      activeTab === t.id
                        ? "bg-white text-blue-700 shadow-sm"
                        : "text-gray-600 hover:text-gray-900"
                    }`}
                  >
                    {t.label}
                  </button>
                ))}
              </div>

              <div className="flex min-h-0 flex-1 flex-col">
                {activeTab === "chat" && (
                  <>
                    <div
                      ref={scrollRef}
                      className="min-h-[200px] flex-1 space-y-3 overflow-y-auto px-3 py-3"
                    >
                      {messages.length === 0 && (
                        <div className="rounded-xl border border-sky-100 bg-sky-50/50 p-3 text-sm text-gray-700">
                          <p className="font-medium text-sky-900">
                            Hi! I&apos;m your tutor.
                          </p>
                          <p className="mt-2 text-gray-600">
                            {hasCourseContext ? (
                              <>
                                Ask me anything about{" "}
                                <strong>{courseTitle}</strong>, or open the{" "}
                                <strong>Notes</strong> or <strong>Quiz</strong>{" "}
                                tab — I&apos;ll auto-generate them from this
                                course.
                              </>
                            ) : (
                              <>
                                Open a course page so I can pull in its title
                                and description, then use{" "}
                                <strong>Notes</strong> or <strong>Quiz</strong>.
                              </>
                            )}
                          </p>
                        </div>
                      )}
                      {messages.map((msg, i) => (
                        <div
                          key={i}
                          className={`flex ${msg.role === "user" ? "justify-end" : "justify-start"}`}
                        >
                          <div
                            className={`max-w-[92%] rounded-2xl px-3 py-2 text-sm leading-relaxed ${
                              msg.role === "user"
                                ? "rounded-br-md bg-blue-600 text-white"
                                : "rounded-bl-md border border-gray-100 bg-gray-50 text-gray-800"
                            }`}
                          >
                            <p className="whitespace-pre-wrap">{msg.content}</p>
                          </div>
                        </div>
                      ))}
                      {loading && (
                        <div className="flex justify-start">
                          <div className="rounded-2xl rounded-bl-md border border-gray-100 bg-gray-50 px-4 py-3 text-sm text-gray-500">
                            <span className="inline-flex gap-1">
                              <span className="animate-bounce">•</span>
                              <span className="animate-bounce [animation-delay:0.15s]">
                                •
                              </span>
                              <span className="animate-bounce [animation-delay:0.3s]">
                                •
                              </span>
                            </span>
                          </div>
                        </div>
                      )}
                    </div>
                    <div className="shrink-0 border-t border-gray-100 p-2">
                      {error && (
                        <p className="mb-2 text-xs text-red-600">{error}</p>
                      )}
                      <div className="flex gap-2">
                        <textarea
                          value={input}
                          onChange={(e) => setInput(e.target.value)}
                          onKeyDown={handleKeyDown}
                          rows={2}
                          placeholder="Ask anything about this course…"
                          className="min-h-[44px] flex-1 resize-none rounded-xl border border-gray-200 px-3 py-2 text-sm focus:border-sky-400 focus:outline-none focus:ring-1 focus:ring-sky-400"
                        />
                        <button
                          type="button"
                          disabled={loading || !input.trim()}
                          onClick={sendChat}
                          className="self-end rounded-xl bg-sky-600 px-3 py-2 text-sm font-medium text-white hover:bg-sky-700 disabled:opacity-50"
                        >
                          Send
                        </button>
                      </div>
                    </div>
                  </>
                )}

                {activeTab === "notes" && (
                  <div className="flex flex-1 flex-col gap-3 overflow-y-auto p-3">
                    {!hasCourseContext ? (
                      <div className="rounded-xl border border-amber-200 bg-amber-50 p-3 text-sm text-amber-900">
                        Open a course page first — the tutor needs the course
                        title and description to write notes.
                      </div>
                    ) : (
                      <>
                        <div className="flex items-center justify-between">
                          <p className="text-xs text-gray-500">
                            Auto-generated from{" "}
                            <strong>{lectureTitle || courseTitle}</strong>.
                          </p>
                          <button
                            type="button"
                            disabled={loading}
                            onClick={generateNotes}
                            className="rounded-lg border border-sky-200 px-2 py-1 text-xs font-medium text-sky-700 hover:bg-sky-50 disabled:opacity-50"
                          >
                            {loading ? "…" : notesContent ? "Regenerate" : "Generate"}
                          </button>
                        </div>

                        <details className="rounded-lg border border-gray-200 bg-white">
                          <summary className="cursor-pointer px-3 py-2 text-xs font-medium text-gray-600">
                            Optional: paste a transcript for richer notes
                          </summary>
                          <div className="border-t border-gray-100 p-2">
                            <textarea
                              value={transcript}
                              onChange={(e) => setTranscript(e.target.value)}
                              rows={3}
                              placeholder="Transcript or key points…"
                              className="w-full rounded-lg border border-gray-200 px-3 py-2 text-sm focus:border-sky-400 focus:outline-none focus:ring-1 focus:ring-sky-400"
                            />
                          </div>
                        </details>

                        {error && (
                          <p className="text-xs text-red-600">{error}</p>
                        )}

                        {loading && !notesContent && (
                          <div className="rounded-xl border border-gray-100 bg-gray-50 p-3 text-sm text-gray-500">
                            Writing notes for{" "}
                            <strong>{lectureTitle || courseTitle}</strong>…
                          </div>
                        )}

                        {notesContent && (
                          <div className="rounded-xl border border-gray-100 bg-white p-3 text-sm text-gray-800 whitespace-pre-wrap leading-relaxed">
                            {notesContent}
                          </div>
                        )}
                      </>
                    )}
                  </div>
                )}

                {activeTab === "quiz" && (
                  <div className="flex flex-1 flex-col gap-3 overflow-y-auto p-3">
                    {!hasCourseContext ? (
                      <div className="rounded-xl border border-amber-200 bg-amber-50 p-3 text-sm text-amber-900">
                        Open a course page first — the tutor needs the course
                        title and description to build a quiz.
                      </div>
                    ) : (
                      <>
                        <div className="flex items-center justify-between gap-2">
                          <label className="flex-1 text-xs font-medium text-gray-600">
                            Difficulty
                            <select
                              value={difficulty}
                              onChange={(e) => setDifficulty(e.target.value)}
                              className="mt-1 w-full rounded-xl border border-gray-200 px-3 py-2 text-sm"
                            >
                              <option value="easy">Easy</option>
                              <option value="moderate">Moderate</option>
                              <option value="hard">Hard</option>
                            </select>
                          </label>
                          <button
                            type="button"
                            disabled={loading}
                            onClick={generateQuiz}
                            className="self-end rounded-lg border border-sky-200 px-3 py-2 text-xs font-medium text-sky-700 hover:bg-sky-50 disabled:opacity-50"
                          >
                            {loading ? "…" : quizContent ? "Regenerate" : "Generate"}
                          </button>
                        </div>

                        <p className="text-xs text-gray-500">
                          10 multiple-choice questions are generated
                          automatically from{" "}
                          <strong>{lectureTitle || courseTitle}</strong>.
                        </p>

                        <details className="rounded-lg border border-gray-200 bg-white">
                          <summary className="cursor-pointer px-3 py-2 text-xs font-medium text-gray-600">
                            Optional transcript
                          </summary>
                          <div className="border-t border-gray-100 p-2">
                            <textarea
                              value={transcript}
                              onChange={(e) => setTranscript(e.target.value)}
                              rows={3}
                              placeholder="Transcript or key points…"
                              className="w-full rounded-lg border border-gray-200 px-3 py-2 text-sm focus:border-sky-400 focus:outline-none focus:ring-1 focus:ring-sky-400"
                            />
                          </div>
                        </details>

                        {error && (
                          <p className="text-xs text-red-600">{error}</p>
                        )}

                        {loading && !quizContent && (
                          <div className="rounded-xl border border-gray-100 bg-gray-50 p-3 text-sm text-gray-500">
                            Building 10 MCQs for{" "}
                            <strong>{lectureTitle || courseTitle}</strong>…
                          </div>
                        )}

                        {quizContent && (
                          <div className="rounded-xl border border-gray-100 bg-white p-3 text-sm text-gray-800 whitespace-pre-wrap leading-relaxed">
                            {quizContent}
                          </div>
                        )}
                      </>
                    )}
                  </div>
                )}
              </div>
            </>
          )}
        </div>
      )}
    </>
  );
}
