"use client";

import { useState } from "react";
import { useMutation, useQuery } from "convex/react";
import { api } from "@/convex/_generated/api";
import {
  ConfirmButton,
  LoanRow,
  LoanSection,
  LoansLoading,
  type Loan,
} from "../../components/LoanList";
import { useSafeAction } from "../../lib/useSafeAction";

const NOTE_MAX = 300; // the server enforces the same limit

// Saying yes opens a short form, because the borrower needs to know where to go
function Answer({ loan }: { loan: Loan }) {
  const [approving, setApproving] = useState(false);
  const [note, setNote] = useState("");
  const approve = useMutation(api.loans.approve);
  const decline = useMutation(api.loans.decline);
  const sayYes = useSafeAction(() => approve({ loanId: loan._id, pickupNote: note }));

  if (!approving) {
    return (
      <div className="flex flex-wrap items-start gap-3">
        <button
          type="button"
          onClick={() => setApproving(true)}
          className="min-h-12 cursor-pointer rounded-lg bg-brand px-5 font-semibold text-white hover:bg-brand-dark"
        >
          Approve
        </button>
        <ConfirmButton
          label="Decline"
          confirmLabel="Yes, decline"
          onConfirm={() => decline({ loanId: loan._id })}
        />
      </div>
    );
  }

  return (
    <form
      className="max-w-xl"
      onSubmit={(e) => {
        e.preventDefault();
        sayYes.run();
      }}
    >
      <label className="font-semibold">
        Where and when can they pick it up?
        <textarea
          required
          autoFocus
          rows={3}
          maxLength={NOTE_MAX}
          value={note}
          onChange={(e) => setNote(e.target.value)}
          placeholder="Come by after 5pm. It is the house with the blue gate."
          className="mt-2 w-full rounded-lg border border-[#8A948F] px-3 py-2.5 text-base font-normal focus:border-brand focus:outline-2 focus:outline-brand"
        />
      </label>
      <p className="mt-1 text-sm text-muted">
        Only {loan.otherPartyName} will see this. We delete it when the tool comes back.
      </p>
      {sayYes.error && (
        <p role="alert" className="mt-3 text-alert">
          {sayYes.error}
        </p>
      )}
      <div className="mt-4 flex flex-wrap gap-3">
        <button
          type="submit"
          disabled={sayYes.busy}
          className="min-h-12 cursor-pointer rounded-lg bg-brand px-5 font-semibold text-white hover:bg-brand-dark disabled:cursor-default disabled:opacity-60"
        >
          {sayYes.busy ? "Approving…" : "Approve and send"}
        </button>
        <button
          type="button"
          onClick={() => setApproving(false)}
          disabled={sayYes.busy}
          className="min-h-12 cursor-pointer rounded-lg border border-line px-5 font-semibold hover:border-ink"
        >
          Go back
        </button>
      </div>
    </form>
  );
}

export default function IncomingPage() {
  // Live: a new request appears here without a refresh
  const loans = useQuery(api.loans.incomingRequests);
  const markReturned = useMutation(api.loans.markReturned);

  const waiting = loans?.filter((loan) => loan.status === "pending") ?? [];
  const lentOut = loans?.filter((loan) => loan.status === "approved") ?? [];
  const earlier =
    loans?.filter((loan) => loan.status !== "pending" && loan.status !== "approved") ?? [];

  return (
    <>
      <h1 className="text-3xl font-bold tracking-tight md:text-[38px]">Incoming</h1>

      {!loans ? (
        <LoansLoading />
      ) : (
        <>
          {waiting.length === 0 && (
            <p className="mt-6 text-lg text-muted">Nobody is waiting for an answer from you.</p>
          )}

          {waiting.length > 0 && (
            <LoanSection title="Waiting for you">
              {waiting.map((loan) => (
                <LoanRow key={loan._id} loan={loan} person={`For ${loan.otherPartyName}`}>
                  <Answer loan={loan} />
                </LoanRow>
              ))}
            </LoanSection>
          )}

          {lentOut.length > 0 && (
            <LoanSection title="Lent out">
              {lentOut.map((loan) => (
                <LoanRow key={loan._id} loan={loan} person={`To ${loan.otherPartyName}`}>
                  <ConfirmButton
                    label="Mark as returned"
                    confirmLabel="Yes, I have it back"
                    onConfirm={() => markReturned({ loanId: loan._id })}
                  />
                </LoanRow>
              ))}
            </LoanSection>
          )}

          {earlier.length > 0 && (
            <LoanSection title="Earlier">
              {earlier.map((loan) => (
                <LoanRow key={loan._id} loan={loan} person={`For ${loan.otherPartyName}`} />
              ))}
            </LoanSection>
          )}
        </>
      )}
    </>
  );
}