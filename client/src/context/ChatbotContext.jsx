import React, {
  createContext,
  useCallback,
  useContext,
  useMemo,
  useState,
} from "react";

const ChatbotContext = createContext(null);

export function ChatbotProvider({ children }) {
  const [courseTitle, setCourseTitle] = useState("");
  const [courseSubtitle, setCourseSubtitle] = useState("");
  const [courseDescription, setCourseDescription] = useState("");
  const [lectureTitle, setLectureTitle] = useState("");
  const [lectureDescription, setLectureDescription] = useState("");

  // Accepts either a string (just the title, kept for backwards compat) or
  // a full course object: { title, subtitle, description }.
  const setCourseContext = useCallback((data) => {
    if (typeof data === "string") {
      setCourseTitle(data);
      setCourseSubtitle("");
      setCourseDescription("");
      return;
    }
    if (data && typeof data === "object") {
      setCourseTitle(data.title || "");
      setCourseSubtitle(data.subtitle || "");
      setCourseDescription(data.description || "");
      return;
    }
    setCourseTitle("");
    setCourseSubtitle("");
    setCourseDescription("");
  }, []);

  const setLectureContext = useCallback(({ title, description }) => {
    setLectureTitle(title || "");
    setLectureDescription(description || "");
  }, []);

  const clearLectureContext = useCallback(() => {
    setLectureTitle("");
    setLectureDescription("");
  }, []);

  const clearAllContext = useCallback(() => {
    setCourseTitle("");
    setCourseSubtitle("");
    setCourseDescription("");
    setLectureTitle("");
    setLectureDescription("");
  }, []);

  const value = useMemo(
    () => ({
      courseTitle,
      courseSubtitle,
      courseDescription,
      lectureTitle,
      lectureDescription,
      setCourseContext,
      setLectureContext,
      clearLectureContext,
      clearAllContext,
    }),
    [
      courseTitle,
      courseSubtitle,
      courseDescription,
      lectureTitle,
      lectureDescription,
      setCourseContext,
      setLectureContext,
      clearLectureContext,
      clearAllContext,
    ]
  );

  return (
    <ChatbotContext.Provider value={value}>{children}</ChatbotContext.Provider>
  );
}

export function useChatbotContext() {
  const ctx = useContext(ChatbotContext);
  if (!ctx) {
    throw new Error("useChatbotContext must be used within ChatbotProvider");
  }
  return ctx;
}
