"use client";

import { useState } from "react";
import { useQuery } from "convex/react";
import { api } from "@/convex/_generated/api";
import { CATEGORY_LABELS, type Category } from "@/app/lib/labels";
import ToolPhoto from "../ToolPhoto";

const FIRST_LOOK = 12; // three rows on a laptop
const GRID = "grid grid-cols-2 gap-x-3.5 gap-y-7 md:grid-cols-4 md:gap-x-6 md:gap-y-10";

export default function AvailableTools() {
  // Live: a tool listed by a neighbour appears here without a refresh
  const tools = useQuery(api.tools.listPublic);
  const [picked, setPicked] = useState<Category | "all">("all");
  const [showAll, setShowAll] = useState(false);

  if (tools === undefined) {
    return (
      <div className={`mt-8 ${GRID}`} aria-busy="true" aria-label="Loading tools">
        {Array.from({ length: 4 }, (_, i) => (
          <div key={i} className="aspect-4/3 rounded-lg bg-line/60" />
        ))}
      </div>
    );
  }

  if (tools.length === 0) {
    return (
      <p className="mt-4 text-lg text-muted">
        Nothing to borrow yet. Be the first to put a tool up.
      </p>
    );
  }

  // Only offer categories that have something in them
  const categories = (Object.keys(CATEGORY_LABELS) as Category[]).filter((category) =>
    tools.some((tool) => tool.category === category)
  );
  // If the last tool in the picked category goes out on loan, fall back to all
  const current = picked !== "all" && categories.includes(picked) ? picked : "all";
  const matching = current === "all" ? tools : tools.filter((tool) => tool.category === current);
  const visible = showAll ? matching : matching.slice(0, FIRST_LOOK);

  return (
    <>
      {categories.length > 1 && (
        <div
          role="group"
          aria-label="Filter by category"
          className="mt-3 flex gap-6 overflow-x-auto md:mt-4 md:gap-8"
        >
          {(["all", ...categories] as const).map((category) => (
            <button
              key={category}
              type="button"
              aria-pressed={current === category}
              onClick={() => setPicked(category)}
              className={`min-h-11 flex-none cursor-pointer border-b-3 text-[17px] font-semibold ${
                current === category ? "border-brand" : "border-transparent hover:text-brand"
              }`}
            >
              {category === "all" ? "All" : CATEGORY_LABELS[category]}
            </button>
          ))}
        </div>
      )}

      <ul className={`mt-6 md:mt-8 ${GRID}`}>
        {visible.map((tool) => (
          <li key={tool._id} className="min-w-0">
            <ToolPhoto name={tool.name} category={tool.category} />
            <p className="mt-3 text-[17px] leading-tight font-semibold wrap-break-word md:text-[19px]">
              {tool.name}
            </p>
            <p className="mt-0.5 text-muted">{CATEGORY_LABELS[tool.category]}</p>
          </li>
        ))}
      </ul>

      {matching.length > visible.length && (
        <button
          type="button"
          onClick={() => setShowAll(true)}
          className="mt-9 min-h-12 cursor-pointer rounded-lg border border-ink px-5 font-semibold hover:border-brand hover:text-brand"
        >
          Show all {matching.length} tools
        </button>
      )}
    </>
  );
}