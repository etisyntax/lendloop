"use client";

import Link from "next/link";
import { useMutation, useQuery } from "convex/react";
import { api } from "@/convex/_generated/api";
import { ConfirmButton, LoanRow, LoanSection, LoansLoading } from "../../components/LoanList";

export default function MyRequestsPage() {
  // Live: the owner's answer shows up here without a refresh
  const loans = useQuery(api.loans.myRequests);
  const cancel = useMutation(api.loans.cancel);

  const active = loans?.filter((loan) => loan.status === "pending" || loan.status === "approved");
  const earlier = loans?.filter((loan) => loan.status !== "pending" && loan.status !== "approved");

  return (
    <>
      <h1 className="text-3xl font-bold tracking-tight md:text-[38px]">My requests</h1>

      {!active || !earlier ? (
        <LoansLoading />
      ) : (
        <>
          {active.length === 0 && (
            <div className="mt-6">
              <p className="text-lg text-muted">You are not borrowing anything right now.</p>
              <Link
                href="/dashboard"
                className="mt-4 inline-flex min-h-12 items-center rounded-lg bg-brand px-5 font-semibold text-white hover:bg-brand-dark"
              >
                Browse tools
              </Link>
            </div>
          )}

          {active.length > 0 && (
            <LoanSection title="Now">
              {active.map((loan) => (
                <LoanRow key={loan._id} loan={loan} person={`From ${loan.otherPartyName}`}>
                  {loan.status === "pending" && (
                    <ConfirmButton
                      label="Cancel request"
                      confirmLabel="Yes, cancel it"
                      onConfirm={() => cancel({ loanId: loan._id })}
                    />
                  )}
                </LoanRow>
              ))}
            </LoanSection>
          )}

          {earlier.length > 0 && (
            <LoanSection title="Earlier">
              {earlier.map((loan) => (
                <LoanRow key={loan._id} loan={loan} person={`From ${loan.otherPartyName}`} />
              ))}
            </LoanSection>
          )}
        </>
      )}
    </>
  );
}