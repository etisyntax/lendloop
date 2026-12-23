"use client";

import { useRef, useState } from "react";
import { useMutation, useQuery } from "convex/react";
import { api } from "@/convex/_generated/api";
import type { Id } from "@/convex/_generated/dataModel";
import { ConfirmButton, LoansLoading } from "../../components/LoanList";
import ToolPhoto from "../../components/ToolPhoto";
import {
  CATEGORY_LABELS,
  CONDITION_LABELS,
  type Category,
  type Condition,
} from "../../lib/labels";
import { useSafeAction } from "../../lib/useSafeAction";

// The server enforces the same limits
const NAME_MAX = 80;
const DESCRIPTION_MAX = 500;

type Values = { name: string; category: Category; condition: Condition; description: string };

const EMPTY: Values = { name: "", category: "power-tools", condition: "good", description: "" };

const inputClass =
  "mt-1.5 min-h-12 w-full rounded-lg border border-[#8A948F] bg-white px-3 text-base font-normal focus:border-brand focus:outline-2 focus:outline-brand";

// Adds a new tool, or edits one when toolId is given
function ToolForm({
  toolId,
  initial,
  onDone,
}: {
  toolId: Id<"tools"> | null;
  initial: Values;
  onDone: (message: string) => void;
}) {
  const [values, setValues] = useState(initial);
  const createTool = useMutation(api.tools.create);
  const updateTool = useMutation(api.tools.update);
  const save = useSafeAction(async () => {
    if (toolId) await updateTool({ toolId, ...values });
    else await createTool(values);
    onDone(toolId ? "Changes saved." : `${values.name.trim()} is up. Neighbours can ask for it now.`);
  });

  return (
    <form
      className="grid gap-4 rounded-xl border border-line p-5 md:p-6"
      onSubmit={(e) => {
        e.preventDefault();
        save.run();
      }}
    >
      <h2 className="text-xl font-semibold md:text-2xl">{toolId ? "Edit tool" : "Lend a tool"}</h2>

      <label className="text-sm font-semibold">
        Name
        <input
          required
          maxLength={NAME_MAX}
          value={values.name}
          onChange={(e) => setValues({ ...values, name: e.target.value })}
          placeholder="Orbital sander"
          className={inputClass}
        />
      </label>

      <div className="grid grid-cols-2 gap-3">
        <label className="min-w-0 text-sm font-semibold">
          Category
          <select
            value={values.category}
            onChange={(e) => setValues({ ...values, category: e.target.value as Category })}
            className={inputClass}
          >
            {Object.entries(CATEGORY_LABELS).map(([value, label]) => (
              <option key={value} value={value}>
                {label}
              </option>
            ))}
          </select>
        </label>
        <label className="min-w-0 text-sm font-semibold">
          Condition
          <select
            value={values.condition}
            onChange={(e) => setValues({ ...values, condition: e.target.value as Condition })}
            className={inputClass}
          >
            {Object.entries(CONDITION_LABELS).map(([value, label]) => (
              <option key={value} value={value}>
                {label}
              </option>
            ))}
          </select>
        </label>
      </div>

      <label className="text-sm font-semibold">
        Description
        <textarea
          required
          rows={4}
          maxLength={DESCRIPTION_MAX}
          value={values.description}
          onChange={(e) => setValues({ ...values, description: e.target.value })}
          placeholder="What comes with it, and anything to know before using it"
          className={`${inputClass} py-2.5`}
        />
      </label>

      {save.error && (
        <p role="alert" className="rounded-lg bg-alert-row px-3 py-2 text-alert">
          {save.error}
        </p>
      )}

      <button
        type="submit"
        disabled={save.busy}
        className="min-h-[54px] cursor-pointer rounded-lg bg-brand px-6 text-lg font-semibold text-white hover:bg-brand-dark disabled:cursor-default disabled:opacity-60"
      >
        {save.busy ? "Saving…" : toolId ? "Save changes" : "Put it up"}
      </button>
      {toolId && (
        <button
          type="button"
          onClick={() => onDone("")}
          disabled={save.busy}
          className="min-h-12 cursor-pointer rounded-lg border border-line font-semibold hover:border-ink"
        >
          Cancel
        </button>
      )}
    </form>
  );
}

export default function MyListingsPage() {
  const tools = useQuery(api.tools.myListings);
  const removeTool = useMutation(api.tools.remove);
  const formRef = useRef<HTMLDivElement>(null);
  const [editingId, setEditingId] = useState<Id<"tools"> | null>(null);
  const [saves, setSaves] = useState(0); // a new key gives a fresh, empty form
  const [notice, setNotice] = useState("");

  const editing = tools?.find((tool) => tool._id === editingId);

  return (
    <>
      <h1 className="text-3xl font-bold tracking-tight md:text-[38px]">My listings</h1>
      <p role="status" className="mt-2 min-h-6 font-medium text-ok">
        {notice}
      </p>

      <div className="mt-4 grid items-start gap-10 lg:grid-cols-[1fr_400px] lg:gap-16">
        {/* First on a phone, on the right on a laptop */}
        <div ref={formRef} className="scroll-mt-4 lg:order-last">
          <ToolForm
            key={`${editing?._id ?? "new"}-${saves}`}
            toolId={editing?._id ?? null}
            initial={
              editing
                ? {
                    name: editing.name,
                    category: editing.category,
                    condition: editing.condition,
                    description: editing.description,
                  }
                : EMPTY
            }
            onDone={(message) => {
              setNotice(message);
              setEditingId(null);
              setSaves((count) => count + 1);
            }}
          />
        </div>

        {!tools ? (
          <LoansLoading />
        ) : tools.length === 0 ? (
          <p className="text-lg text-muted">You have not put up any tools yet.</p>
        ) : (
          <ul className="border-b border-line">
            {tools.map((tool) => (
              <li key={tool._id} className="flex gap-4 border-t border-line py-5 md:gap-6">
                <div className="w-24 flex-none md:w-36">
                  <ToolPhoto name={tool.name} category={tool.category} sizes="150px" faded={!tool.available} />
                </div>
                <div className="min-w-0 flex-1">
                  <h2 className="text-lg leading-tight font-semibold wrap-break-word md:text-xl">
                    {tool.name}
                  </h2>
                  <p className="mt-1 text-muted">
                    {CATEGORY_LABELS[tool.category]}, {CONDITION_LABELS[tool.condition].toLowerCase()}{" "}
                    condition
                  </p>
                  <p className="line-clamp-2 text-muted">{tool.description}</p>
                  <p className={`font-medium ${tool.available ? "text-ok" : "text-wait"}`}>
                    {tool.available ? "Available" : "Out on loan"}
                  </p>
                  <div className="mt-4 flex flex-wrap items-start gap-3">
                    <button
                      type="button"
                      onClick={() => {
                        setNotice("");
                        setEditingId(tool._id);
                        formRef.current?.scrollIntoView();
                      }}
                      className="min-h-12 cursor-pointer rounded-lg border border-line px-5 font-semibold hover:border-ink"
                    >
                      Edit
                    </button>
                    {/* A tool someone is holding can't be removed. The server checks this too. */}
                    {tool.available && (
                      <ConfirmButton
                        label="Remove"
                        confirmLabel="Yes, remove it"
                        onConfirm={() => removeTool({ toolId: tool._id })}
                      />
                    )}
                  </div>
                </div>
              </li>
            ))}
          </ul>
        )}
      </div>
    </>
  );
}