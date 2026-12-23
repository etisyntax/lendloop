"use client";

import { useState, type ReactNode } from "react";
import type { FunctionReturnType } from "convex/server";
import { api } from "@/convex/_generated/api";
import { dateRange, niceDate } from "../lib/dates";
import { useSafeAction } from "../lib/useSafeAction";
import ToolPhoto from "./ToolPhoto";

// My requests and Incoming receive loans in the same shape
export type Loan = NonNullable<FunctionReturnType<typeof api.loans.myRequests>>[number];

export const LOAN_STATUS: Record<Loan["status"], { label: string; colour: string }> = {
  pending: { label: "Waiting for an answer", colour: "text-wait" },
  approved: { label: "Approved", colour: "text-ok" },
  declined: { label: "Declined", colour: "text-muted" },
  returned: { label: "Returned", colour: "text-muted" },
  cancelled: { label: "Cancelled", colour: "text-muted" },
};

const EMAIL_NAMES: Record<string, string> = {
  requested: "Request email",
  approved: "Approval email",
  declined: "Decline email",
  cancelled: "Cancellation email",
  returned: "Return email",
  overdue: "Late reminder",
};

// What the automations did for this loan, e.g. "Late reminder sent 23 December at 10:40"
function Activity({ loan }: { loan: Loan }) {
  if (loan.activity.length === 0) return null;
  return (
    <ul className="mt-3 text-sm text-muted">
      {loan.activity.map((event) => {
        const name = EMAIL_NAMES[event.email] ?? "Email";
        const when = new Date(event.updatedAt).toLocaleString("en-GB", {
          day: "numeric",
          month: "long",
          hour: "2-digit",
          minute: "2-digit",
        });
        return (
          <li key={event._id}>
            {event.outcome === "sent" ? `${name} sent ${when}` : `${name} could not be sent, ${when}`}
          </li>
        );
      })}
    </ul>
  );
}

export function LoanSection({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className="mt-9">
      <h2 className="text-xl font-semibold md:text-2xl">{title}</h2>
      <ul className="mt-3 border-b border-line">{children}</ul>
    </section>
  );
}

export function LoanRow({
  loan,
  person,
  children,
}: {
  loan: Loan;
  person: string; // e.g. "From Amara Obi"
  children?: ReactNode; // the buttons this person may use
}) {
  const status = LOAN_STATUS[loan.status];
  return (
    <li className="flex gap-4 border-t border-line py-5 md:gap-6">
      <div className="w-24 flex-none md:w-36">
        {loan.toolCategory ? (
          <ToolPhoto name={loan.toolName} category={loan.toolCategory} sizes="150px" />
        ) : (
          <div className="aspect-4/3 rounded-lg bg-line/60" />
        )}
      </div>
      <div className="min-w-0 flex-1">
        <h3 className="text-lg leading-tight font-semibold wrap-break-word md:text-xl">
          {loan.toolName}
        </h3>
        <p className="mt-1 text-muted">
          {person}
          {loan.otherPartyTrusted && (
            <span className="font-semibold text-brand">, Trusted Lender</span>
          )}
        </p>
        <p className="text-muted">{dateRange(loan.startDate, loan.endDate)}</p>
        <p className={`font-medium ${loan.overdue ? "text-alert" : status.colour}`}>
          {loan.overdue ? `Late, was due back ${niceDate(loan.endDate)}` : status.label}
        </p>
        {loan.pickupNote && (
          <p className="mt-3 max-w-xl rounded-lg bg-picked px-4 py-3 whitespace-pre-line wrap-break-word">
            <span className="block text-sm font-semibold">Pick up</span>
            {loan.pickupNote}
          </p>
        )}
        <Activity loan={loan} />
        {children && <div className="mt-4">{children}</div>}
      </div>
    </li>
  );
}

export function LoansLoading() {
  return (
    <div className="mt-9" aria-busy="true" aria-label="Loading">
      {Array.from({ length: 3 }, (_, i) => (
        <div key={i} className="flex gap-6 border-t border-line py-5">
          <div className="aspect-4/3 w-24 flex-none rounded-lg bg-line/60 md:w-36" />
          <div className="mt-1 h-5 w-48 rounded bg-line/60" />
        </div>
      ))}
    </div>
  );
}

const quiet =
  "min-h-12 cursor-pointer rounded-lg border border-line px-5 font-semibold hover:border-ink disabled:cursor-default disabled:opacity-60";

// Asks "are you sure" in place, because these steps can't be undone
export function ConfirmButton({
  label,
  confirmLabel,
  onConfirm,
}: {
  label: string;
  confirmLabel: string;
  onConfirm: () => Promise<unknown>;
}) {
  const [asking, setAsking] = useState(false);
  const action = useSafeAction(onConfirm);

  if (!asking) {
    return (
      <button type="button" onClick={() => setAsking(true)} className={quiet}>
        {label}
      </button>
    );
  }
  return (
    <div>
      <div className="flex flex-wrap gap-3">
        <button
          type="button"
          onClick={() => action.run()}
          disabled={action.busy}
          className="min-h-12 cursor-pointer rounded-lg bg-ink px-5 font-semibold text-white disabled:cursor-default disabled:opacity-60"
        >
          {action.busy ? "One moment…" : confirmLabel}
        </button>
        <button type="button" onClick={() => setAsking(false)} disabled={action.busy} className={quiet}>
          Go back
        </button>
      </div>
      {action.error && (
        <p role="alert" className="mt-3 text-alert">
          {action.error}
        </p>
      )}
    </div>
  );
}