"use client";

import { useEffect, useState } from "react";
import { SAMPLE } from "@/components/landing/try-question";

/**
 * A touchable slice of the exam screen for /premium (agy's top pick,
 * 2026-12-01): the visitor highlights a sentence, adds a note, moves the
 * question navigator, and the timer starts when they do. Instead of a
 * screenshot of "the real exam screen", they use it.
 *
 * Nothing is sent or saved. The paragraph is the same free, public passage as
 * the landing page's sample question (verbatim, from components/landing).
 * Drawn in the player's own light look in both themes, like the real player.
 */
const SENTENCES = (SAMPLE.passage + SAMPLE.evidence).split(/(?<=\.)\s+/).filter(Boolean);
const QUESTIONS = Array.from({ length: SAMPLE.totalQuestions }, (_, i) => 27 + i);
const START_SECONDS = 60 * 60;

export function ExamScreenDemo() {
  const [selected, setSelected] = useState<number | null>(null);
  const [highlighted, setHighlighted] = useState<Set<number>>(new Set());
  const [notes, setNotes] = useState<Record<number, string>>({});
  const [current, setCurrent] = useState(27);
  const [started, setStarted] = useState(false);
  const [left, setLeft] = useState(START_SECONDS);

  // The clock runs only once the visitor has touched something, like a real
  // sitting, and stops at zero.
  useEffect(() => {
    if (!started) return;
    const id = setInterval(() => setLeft((s) => Math.max(0, s - 1)), 1000);
    return () => clearInterval(id);
  }, [started]);

  const touch = () => setStarted(true);
  const pick = (i: number) => {
    touch();
    setSelected((s) => (s === i ? null : i));
  };
  const toggleHighlight = (i: number) => {
    setHighlighted((h) => {
      const next = new Set(h);
      if (next.has(i)) next.delete(i);
      else next.add(i);
      return next;
    });
    setSelected(null);
  };
  const addNote = (i: number) => {
    setNotes((n) => (i in n ? n : { ...n, [i]: "" }));
    setSelected(null);
  };

  const mm = String(Math.floor(left / 60)).padStart(2, "0");
  const ss = String(left % 60).padStart(2, "0");
  const noteKeys = Object.keys(notes).map(Number);

  return (
    <div>
      <div
        role="group"
        aria-label="Try the exam screen"
        className="overflow-hidden rounded-2xl border border-border bg-white text-left text-[#1f1f1f] shadow-soft [color-scheme:light]"
      >
        {/* Top bar */}
        <div className="flex items-center justify-between gap-2 border-b border-[#e6e6e6]! px-3 py-2.5 sm:px-4">
          <span className="rounded-full bg-[#dff5e6] px-2.5 py-0.5 text-xs font-bold tracking-[0.12em] text-[#14532d]">
            PRACTICE
          </span>
          <span className="font-semibold tabular-nums" aria-label={`Time left ${mm} minutes ${ss} seconds`}>
            {mm}:{ss}
          </span>
          <span className="text-xs text-[#555]">
            {noteKeys.length > 0 ? `Notes (${noteKeys.length})` : "Notes"}
          </span>
        </div>

        <div className="m-3 rounded border border-[#d9d9d9]! bg-[#f4f4f2] px-3 py-2 text-[13px] sm:mx-4">
          <p className="font-bold">Part 3</p>
          <p className="italic">
            Read the text and answer questions <b>27–40</b>.
          </p>
        </div>

        {/* Passage */}
        <div className="px-3 pb-3 sm:px-4">
          <p className="font-bold">{SAMPLE.title}</p>
          <div className="mt-2 flex gap-3 text-[13px] leading-[1.7] sm:text-sm">
            <span className="font-bold">{SAMPLE.letter}</span>
            <p>
              {SENTENCES.map((s, i) => (
                <span key={i}>
                  <span
                    role="button"
                    tabIndex={0}
                    aria-pressed={selected === i}
                    aria-label={`${s}${highlighted.has(i) ? " (highlighted)" : ""}${i in notes ? " (has a note)" : ""}`}
                    onClick={() => pick(i)}
                    onKeyDown={(e) => {
                      if (e.key === "Enter" || e.key === " ") {
                        e.preventDefault();
                        pick(i);
                      }
                    }}
                    className={`cursor-pointer box-decoration-clone rounded-sm outline-none focus-visible:ring-2 focus-visible:ring-[#2563eb] ${
                      selected === i
                        ? "bg-[#1d4ed8] text-white"
                        : highlighted.has(i)
                          ? "bg-[#fde68a]"
                          : "hover:bg-[#eef2ff]"
                    } ${i in notes ? "underline decoration-[#b5502a] decoration-dotted decoration-2 underline-offset-4" : ""}`}
                  >
                    {s}
                  </span>
                  {selected === i && (
                    <span className="mx-1 inline-flex translate-y-0.5 overflow-hidden rounded border border-[#cfcfcf]! bg-white align-middle text-xs text-[#333] shadow-sm">
                      <button type="button" onClick={() => addNote(i)} className="px-2.5 py-1 hover:bg-[#f1f1f1]">
                        Note
                      </button>
                      <button
                        type="button"
                        onClick={() => toggleHighlight(i)}
                        className="border-l border-[#cfcfcf]! px-2.5 py-1 hover:bg-[#f1f1f1]"
                      >
                        {highlighted.has(i) ? "Clear" : "Highlight"}
                      </button>
                    </span>
                  )}{" "}
                </span>
              ))}
            </p>
          </div>

          {noteKeys.length > 0 && (
            <div className="mt-3 space-y-2">
              {noteKeys.map((i) => (
                <label key={i} className="block rounded border border-[#f0d9a8]! bg-[#fff8e6] p-2 text-xs">
                  <span className="block text-[#6b5320]">Note on “{SENTENCES[i].split(" ").slice(0, 5).join(" ")}…”</span>
                  <input
                    value={notes[i]}
                    onChange={(e) => setNotes((n) => ({ ...n, [i]: e.target.value }))}
                    placeholder="Type your note"
                    className="mt-1 w-full rounded border border-[#e5cf9c]! bg-white px-2 py-1 text-[13px] outline-none focus:border-[#b5502a]!"
                  />
                </label>
              ))}
            </div>
          )}
        </div>

        {/* Question navigator */}
        <nav aria-label="Question navigator" className="border-t border-[#e6e6e6]! px-3 py-2 sm:px-4">
          <div className="flex items-center gap-2 overflow-x-auto">
            <span className="shrink-0 text-[13px] font-bold">Part 3</span>
            {QUESTIONS.map((q) => (
              <button
                key={q}
                type="button"
                aria-current={q === current ? "true" : undefined}
                onClick={() => {
                  touch();
                  setCurrent(q);
                }}
                className={`h-7 min-w-7 shrink-0 rounded-sm px-1 text-[13px] tabular-nums ${
                  q === current ? "border-2 border-[#2563eb]! font-bold" : "border border-transparent! hover:bg-[#f1f1f1]"
                }`}
              >
                {q}
              </button>
            ))}
          </div>
        </nav>
      </div>
      <p className="mt-3 text-center text-sm text-muted">
        Try it: tap a sentence to highlight it or add a note. The timer starts when you do.
      </p>
    </div>
  );
}
