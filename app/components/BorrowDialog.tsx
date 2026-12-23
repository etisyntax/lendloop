"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { useMutation } from "convex/react";
import type { FunctionReturnType } from "convex/server";
import { api } from "@/convex/_generated/api";
import { CATEGORY_LABELS, CONDITION_LABELS } from "../lib/labels";
import { useSafeAction } from "../lib/useSafeAction";
import ToolPhoto from "./ToolPhoto";

export type MemberTool = NonNullable<
  FunctionReturnType<typeof api.tools.listForMembers>
>[number];

const MAX_LOAN_DAYS = 30; // the server enforces the same limit
const DAY = 86_400_000;

function addDays(date: string, days: number): string {
  return new Date(Date.parse(date) + days * DAY).toISOString().slice(0, 10);
}

// The server works in UTC. Taking the later of the two dates means we
// never offer a day the server would call "in the past".
function firstDay(): string {
  const now = new Date();
  const utc = now.toISOString().slice(0, 10);
  const local = now.toLocaleDateString("en-CA"); // gives YYYY-MM-DD
  return local > utc ? local : utc;
}

const niceDate = (date: string) =>
  new Date(date).toLocaleDateString("en-GB", { day: "numeric", month: "long", timeZone: "UTC" });

const inputClass =
  "mt-1.5 min-h-12 w-full rounded-lg border border-[#8A948F] bg-white px-3 text-base font-normal focus:border-brand focus:outline-2 focus:outline-brand";

export default function BorrowDialog({ tool, onClose }: { tool: MemberTool; onClose: () => void }) {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const [today] = useState(firstDay);
  const [startDate, setStartDate] = useState("");
  const [endDate, setEndDate] = useState("");
  const [sent, setSent] = useState(false);

  const requestBorrow = useMutation(api.loans.requestBorrow);
  const send = useSafeAction(async () => {
    await requestBorrow({ toolId: tool._id, startDate, endDate });
    setSent(true);
  });

  // The browser's own dialog keeps the keyboard inside and closes on Esc
  useEffect(() => {
    dialogRef.current?.showModal();
  }, []);

  const days = startDate && endDate ? (Date.parse(endDate) - Date.parse(startDate)) / DAY + 1 : 0;
  const owner = tool.isMine ? "you" : tool.ownerName;

  return (
    <dialog
      ref={dialogRef}
      aria-labelledby="borrow-title"
      onClose={onClose}
      // A click on the dark area lands on the dialog itself
      onClick={(e) => e.target === e.currentTarget && dialogRef.current?.close()}
      className="m-auto w-[calc(100%-2rem)] max-w-3xl rounded-xl bg-white text-ink backdrop:bg-ink/60"
    >
      <div className="grid gap-6 p-5 md:grid-cols-2 md:gap-8 md:p-8">
        <div>
          <ToolPhoto name={tool.name} category={tool.category} sizes="(min-width: 768px) 360px, 90vw" />
          <p className="mt-4 wrap-break-word text-muted">{tool.description}</p>
        </div>

        <div>
          <h2 id="borrow-title" className="text-2xl font-bold tracking-tight wrap-break-word md:text-3xl">
            {tool.name}
          </h2>
          <p className="mt-1 text-muted">
            {CATEGORY_LABELS[tool.category]}, {CONDITION_LABELS[tool.condition].toLowerCase()} condition
          </p>
          <p className="mt-1 text-muted">
            Owned by {owner}
            {tool.ownerTrusted && <span className="font-semibold text-brand">, Trusted Lender</span>}
          </p>

          {tool.isMine ? (
            <div className="mt-6">
              <p>This is your own tool, so you can&apos;t borrow it.</p>
              <Link href="/dashboard/listings" className="mt-3 inline-block font-semibold text-brand underline">
                Edit it in My listings
              </Link>
            </div>
          ) : sent ? (
            <div role="status" className="mt-6">
              <p className="text-lg font-semibold">Request sent</p>
              <p className="mt-1 text-muted">
                You asked for {niceDate(startDate)}
                {days > 1 && ` to ${niceDate(endDate)}`}. {tool.ownerName} will say yes or no.
              </p>
              <Link href="/dashboard/requests" className="mt-3 inline-block font-semibold text-brand underline">
                See it in My requests
              </Link>
            </div>
          ) : (
            <form
              className="mt-5"
              onSubmit={(e) => {
                e.preventDefault();
                send.run();
              }}
            >
              {!tool.available && (
                <p className="mb-4 font-medium text-wait">
                  Out on loan right now. You can still ask for later dates.
                </p>
              )}
              <div className="grid grid-cols-2 gap-3">
                <label className="min-w-0 text-sm font-semibold">
                  From
                  <input
                    type="date"
                    required
                    min={today}
                    value={startDate}
                    onChange={(e) => {
                      const start = e.target.value;
                      setStartDate(start);
                      // Keep the end date inside the allowed range
                      if (endDate && start && (endDate < start || endDate > addDays(start, MAX_LOAN_DAYS))) {
                        setEndDate("");
                      }
                    }}
                    className={inputClass}
                  />
                </label>
                <label className="min-w-0 text-sm font-semibold">
                  Until
                  <input
                    type="date"
                    required
                    disabled={!startDate}
                    min={startDate || today}
                    max={startDate ? addDays(startDate, MAX_LOAN_DAYS) : undefined}
                    value={endDate}
                    onChange={(e) => setEndDate(e.target.value)}
                    className={`${inputClass} disabled:bg-line/40`}
                  />
                </label>
              </div>
              <p className="mt-2 text-sm text-muted">
                {days > 0
                  ? `You would have it for ${days} ${days === 1 ? "day" : "days"}.`
                  : `You can keep it for up to ${MAX_LOAN_DAYS} days.`}
              </p>

              {send.error && (
                <p role="alert" className="mt-3 rounded-lg bg-alert-row px-3 py-2 text-alert">
                  {send.error}
                </p>
              )}

              <button
                type="submit"
                disabled={send.busy}
                className="mt-5 min-h-[54px] w-full cursor-pointer rounded-lg bg-brand px-6 text-lg font-semibold text-white hover:bg-brand-dark disabled:cursor-default disabled:opacity-60"
              >
                {send.busy ? "Sending…" : "Ask to borrow"}
              </button>
            </form>
          )}

          <button
            type="button"
            onClick={() => dialogRef.current?.close()}
            className="mt-3 min-h-12 w-full cursor-pointer rounded-lg border border-line font-semibold hover:border-ink"
          >
            Close
          </button>
        </div>
      </div>
    </dialog>
  );
}