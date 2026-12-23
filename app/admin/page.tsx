"use client";

import { useConvexAuth, useMutation, useQuery } from "convex/react";
import type { FunctionReturnType } from "convex/server";
import { api } from "@/convex/_generated/api";
import { ConfirmButton, LOAN_STATUS } from "../components/LoanList";
import TopBar from "../components/TopBar";
import { dateRange } from "../lib/dates";
import { CATEGORY_LABELS } from "../lib/labels";
import { useSafeAction } from "../lib/useSafeAction";

type Lender = NonNullable<FunctionReturnType<typeof api.admin.lenders>>[number];

const HEADING = "text-xl font-semibold md:text-2xl";
const CELL = "py-4 pr-6 align-top";

function LenderRow({ lender }: { lender: Lender }) {
  const setTrusted = useMutation(api.admin.setTrustedLender);
  const change = useSafeAction(() =>
    setTrusted({ userId: lender._id, trusted: !lender.trustedLender })
  );
  return (
    <li className="flex flex-wrap items-center justify-between gap-x-6 gap-y-3 border-t border-line py-4">
      <div className="min-w-0">
        <p className="font-semibold wrap-break-word">{lender.name}</p>
        <p className="text-muted">
          {lender.toolCount} {lender.toolCount === 1 ? "tool" : "tools"}
          {lender.trustedLender && <span className="font-semibold text-brand">, Trusted Lender</span>}
        </p>
        {change.error && (
          <p role="alert" className="text-alert">
            {change.error}
          </p>
        )}
      </div>
      <button
        type="button"
        onClick={() => change.run()}
        disabled={change.busy}
        className="min-h-12 cursor-pointer rounded-lg border border-line px-5 font-semibold hover:border-ink disabled:cursor-default disabled:opacity-60"
      >
        {lender.trustedLender ? "Remove Trusted Lender" : "Make Trusted Lender"}
      </button>
    </li>
  );
}

// Only shown to admins. The queries below also refuse anyone else on the server.
function AdminPanel() {
  const loans = useQuery(api.admin.allLoans);
  const lenders = useQuery(api.admin.lenders);
  const tools = useQuery(api.tools.listForMembers, {});
  const removeTool = useMutation(api.tools.remove);

  if (!loans || !lenders || !tools) return <p className="mt-6 text-lg text-muted">Loading…</p>;

  return (
    <>
      <section className="mt-9">
        <h2 className={HEADING}>All loans</h2>
        {loans.length === 0 ? (
          <p className="mt-3 text-muted">Nobody has borrowed anything yet.</p>
        ) : (
          <div className="mt-3 overflow-x-auto">
            <table className="w-full min-w-[720px] text-left">
              <thead>
                <tr className="text-muted">
                  {["Tool", "Borrower", "Lender", "Dates", "Status"].map((title) => (
                    <th key={title} scope="col" className="py-2 pr-6 font-medium">
                      {title}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {loans.map((loan) => (
                  <tr key={loan._id} className="border-t border-line">
                    <td className={`${CELL} font-semibold`}>{loan.toolName}</td>
                    <td className={CELL}>{loan.borrowerName}</td>
                    <td className={CELL}>{loan.lenderName}</td>
                    <td className={CELL}>{dateRange(loan.startDate, loan.endDate)}</td>
                    <td
                      className={`${CELL} font-medium ${
                        loan.overdue ? "text-alert" : LOAN_STATUS[loan.status].colour
                      }`}
                    >
                      {loan.overdue ? "Late" : LOAN_STATUS[loan.status].label}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>

      <div className="mt-12 grid items-start gap-12 lg:grid-cols-2 lg:gap-18">
        <section>
          <h2 className={HEADING}>Lenders</h2>
          <ul className="mt-3 border-b border-line">
            {lenders.map((lender) => (
              <LenderRow key={lender._id} lender={lender} />
            ))}
          </ul>
        </section>

        <section>
          <h2 className={HEADING}>Listings</h2>
          <ul className="mt-3 border-b border-line">
            {tools.map((tool) => (
              <li
                key={tool._id}
                className="flex flex-wrap items-center justify-between gap-x-6 gap-y-3 border-t border-line py-4"
              >
                <div className="min-w-0">
                  <p className="font-semibold wrap-break-word">{tool.name}</p>
                  <p className="text-muted">
                    {CATEGORY_LABELS[tool.category]}, from {tool.ownerName}
                  </p>
                </div>
                {tool.available ? (
                  <ConfirmButton
                    label="Remove"
                    confirmLabel="Yes, remove it"
                    onConfirm={() => removeTool({ toolId: tool._id })}
                  />
                ) : (
                  <p className="font-medium text-wait">Out on loan</p>
                )}
              </li>
            ))}
          </ul>
        </section>
      </div>
    </>
  );
}

export default function AdminPage() {
  const { isLoading, isAuthenticated } = useConvexAuth();
  const me = useQuery(api.users.me);
  const checking = isLoading || me === undefined || (isAuthenticated && me === null);

  return (
    <>
      <TopBar />
      <main className="mx-auto max-w-360 px-5 pt-6 pb-20 md:px-14">
        <h1 className="text-3xl font-bold tracking-tight md:text-[38px]">Admin</h1>
        {checking ? (
          <p className="mt-6 text-lg text-muted">Loading…</p>
        ) : me?.role === "admin" ? (
          <AdminPanel />
        ) : (
          <p className="mt-6 text-lg text-muted">Only admins can see this page.</p>
        )}
      </main>
    </>
  );
}