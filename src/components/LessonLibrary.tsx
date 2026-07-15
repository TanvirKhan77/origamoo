"use client";

import Link from "next/link";
import { ArrowRight, Search } from "lucide-react";
import { useMemo, useState } from "react";
import { lessons } from "@/data/lessons";
import { OrigamiThumbnail } from "./OrigamiThumbnail";

const categories = ["All", "Animals", "Flowers", "Geometric"] as const;

export function LessonLibrary() {
  const [query, setQuery] = useState("");
  const [category, setCategory] = useState<(typeof categories)[number]>("All");

  const filtered = useMemo(() => {
    const normalized = query.trim().toLowerCase();
    return lessons.filter((lesson) => {
      const matchesCategory = category === "All" || lesson.category === category;
      const matchesQuery =
        !normalized ||
        `${lesson.title} ${lesson.japanese} ${lesson.category} ${lesson.difficulty}`
          .toLowerCase()
          .includes(normalized);
      return matchesCategory && matchesQuery;
    });
  }, [category, query]);

  return (
    <>
      <div className="library-toolbar">
        <label className="search-box">
          <Search size={19} strokeWidth={1.6} />
          <span className="sr-only">Search lessons</span>
          <input
            type="search"
            placeholder="Search designs, levels, or styles…"
            value={query}
            onChange={(event) => setQuery(event.target.value)}
          />
        </label>
        <div className="filters" aria-label="Filter lessons by category">
          {categories.map((item) => (
            <button
              className={`filter-chip ${category === item ? "is-active" : ""}`}
              key={item}
              type="button"
              onClick={() => setCategory(item)}
            >
              {item}
            </button>
          ))}
        </div>
      </div>

      <div className="library-grid" aria-live="polite">
        {filtered.map((lesson) => {
          const href = lesson.slug === "crane" ? "/learn/crane" : "/studio";
          return (
            <article className="lesson-card" key={lesson.slug}>
              <div className="lesson-visual">
                <OrigamiThumbnail shape={lesson.shape} color={lesson.accent} />
                <span className="lesson-meta">{lesson.minutes} min · {lesson.steps} steps</span>
              </div>
              <div className="lesson-body">
                <div className="lesson-kicker">
                  <span>{lesson.category} · {lesson.japanese}</span>
                  <span>{lesson.difficulty}</span>
                </div>
                <h2 className="lesson-title">{lesson.title}</h2>
                <p>{lesson.description}</p>
                <Link className="lesson-link" href={href}>
                  {lesson.slug === "crane" ? "Begin guided fold" : "Explore in studio"}
                  <ArrowRight size={15} />
                </Link>
              </div>
            </article>
          );
        })}
        {filtered.length === 0 && (
          <div className="library-empty">
            No folds match that search yet. Try a different shape or category.
          </div>
        )}
      </div>
    </>
  );
}
