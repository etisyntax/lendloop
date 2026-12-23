"use client";

import { useState } from "react";
import { useQuery } from "convex/react";
import { api } from "@/convex/_generated/api";
import BorrowDialog, { type MemberTool } from "../components/BorrowDialog";
import ToolPhoto from "../components/ToolPhoto";
import { CATEGORY_LABELS, type Category } from "../lib/labels";

const GRID = "grid grid-cols-2 gap-x-3.5 gap-y-8 md:grid-cols-3 md:gap-x-6 lg:grid-cols-4 lg:gap-y-10";

export default function BrowsePage() {
  // Live: when a tool goes out or comes back, this page updates itself
  const tools = useQuery(api.tools.listForMembers, {});
  const [category, setCategory] = useState<Category | "all">("all");
  const [search, setSearch] = useState("");
  const [openTool, setOpenTool] = useState<MemberTool | null>(null);

  const words = search.trim().toLowerCase();
  const matching = tools?.filter(
    (tool) =>
      (category === "all" || tool.category === category) &&
      `${tool.name} ${tool.description}`.toLowerCase().includes(words)
  );

  return (
    <>
      <div className="flex flex-wrap items-end justify-between gap-4">
        <h1 className="text-3xl font-bold tracking-tight md:text-[38px]">Browse tools</h1>
        <input
          type="search"
          aria-label="Search tools"
          placeholder="Search tools"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          className="min-h-12 w-full rounded-lg border border-[#8A948F] px-4 text-base focus:border-brand focus:outline-2 focus:outline-brand sm:w-72"
        />
      </div>

      <div role="group" aria-label="Filter by category" className="mt-4 flex gap-6 overflow-x-auto md:gap-8">
        {(["all", ...Object.keys(CATEGORY_LABELS)] as (Category | "all")[]).map((value) => (
          <button
            key={value}
            type="button"
            aria-pressed={category === value}
            onClick={() => setCategory(value)}
            className={`min-h-11 flex-none cursor-pointer border-b-3 text-[17px] font-semibold ${
              category === value ? "border-brand" : "border-transparent hover:text-brand"
            }`}
          >
            {value === "all" ? "All" : CATEGORY_LABELS[value]}
          </button>
        ))}
      </div>

      {!matching ? (
        <div className={`mt-8 ${GRID}`} aria-busy="true" aria-label="Loading tools">
          {Array.from({ length: 8 }, (_, i) => (
            <div key={i} className="aspect-4/3 rounded-lg bg-line/60" />
          ))}
        </div>
      ) : matching.length === 0 ? (
        <div className="mt-10">
          <p className="text-xl font-semibold">No tools found</p>
          <p className="mt-1 text-muted">
            {tools?.length ? "Try another word or category." : "Nobody has put a tool up yet."}
          </p>
        </div>
      ) : (
        <ul className={`mt-8 ${GRID}`}>
          {matching.map((tool) => (
            <li key={tool._id} className="min-w-0">
              <button
                type="button"
                onClick={() => setOpenTool(tool)}
                className="group block w-full cursor-pointer rounded-lg text-left focus-visible:outline-3 focus-visible:outline-offset-4 focus-visible:outline-brand"
              >
                <ToolPhoto name={tool.name} category={tool.category} faded={!tool.available} />
                <span className="mt-3 block text-[17px] leading-tight font-semibold wrap-break-word group-hover:underline md:text-[19px]">
                  {tool.name}
                </span>
                <span className="mt-1 block text-muted">
                  {tool.isMine ? "Your tool" : `From ${tool.ownerName}`}
                </span>
                {tool.ownerTrusted && (
                  <span className="block font-semibold text-brand">Trusted Lender</span>
                )}
                <span className={`block font-medium ${tool.available ? "text-ok" : "text-wait"}`}>
                  {tool.available ? "Available" : "Out on loan"}
                </span>
              </button>
            </li>
          ))}
        </ul>
      )}

      {openTool && (
        <BorrowDialog key={openTool._id} tool={openTool} onClose={() => setOpenTool(null)} />
      )}
    </>
  );
}