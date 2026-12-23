"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { SignInButton, UserButton } from "@clerk/nextjs";
import { useQuery } from "convex/react";
import { api } from "@/convex/_generated/api";
import { useStoreUser } from "../useStoreUser";
import Logo from "./Logo";

const VISITOR_LINKS = [
  { href: "/#tools", label: "Tools" },
  { href: "/#how", label: "How it works" },
  { href: "/#questions", label: "Questions" },
];

const MEMBER_LINKS = [
  { href: "/dashboard", label: "Browse" },
  { href: "/dashboard/listings", label: "My listings" },
  { href: "/dashboard/requests", label: "My requests" },
  { href: "/dashboard/incoming", label: "Incoming" },
];

export default function TopBar() {
  const pathname = usePathname();
  const { isLoading, isReady } = useStoreUser();

  // "skip" means: don't ask Convex until the user record exists
  const me = useQuery(api.users.me, isReady ? {} : "skip");
  const incoming = useQuery(api.loans.incomingRequests, isReady ? {} : "skip");
  const waiting = incoming?.filter((loan) => loan.status === "pending").length ?? 0;

  const isActive = (href: string) =>
    href === "/dashboard" ? pathname === "/dashboard" : pathname.startsWith(href);

  const memberLinks =
    me?.role === "admin" ? [...MEMBER_LINKS, { href: "/admin", label: "Admin" }] : MEMBER_LINKS;

  return (
    <header className="mx-auto flex max-w-360 flex-wrap items-center gap-x-12 px-5 py-3 md:px-14 md:py-5">
      <Logo />

      {isReady ? (
        // On a phone the menu drops to its own row and slides sideways
        <nav
          aria-label="Main"
          className="order-last -ml-1 flex w-full gap-4 overflow-x-auto lg:order-none lg:w-auto"
        >
          {memberLinks.map((link) => (
            <Link
              key={link.href}
              href={link.href}
              aria-current={isActive(link.href) ? "page" : undefined}
              className={`inline-flex min-h-11 flex-none items-center gap-2 border-b-3 px-1 text-[17px] font-medium focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-brand ${
                isActive(link.href) ? "border-brand" : "border-transparent hover:text-brand"
              }`}
            >
              {link.label}
              {link.href === "/dashboard/incoming" && waiting > 0 && (
                <span
                  aria-label={`${waiting} waiting`}
                  className="rounded bg-brand px-1.5 text-sm font-semibold text-white"
                >
                  {waiting}
                </span>
              )}
            </Link>
          ))}
        </nav>
      ) : (
        <nav aria-label="Main" className="hidden gap-8 md:flex">
          {VISITOR_LINKS.map((link) => (
            <Link
              key={link.href}
              href={link.href}
              className="inline-flex min-h-11 items-center text-[17px] font-medium hover:text-brand"
            >
              {link.label}
            </Link>
          ))}
        </nav>
      )}

      <div className="ml-auto flex min-h-12 items-center gap-3">
        {isLoading ? (
          // Holds the space while we check, so the bar doesn't jump
          <span className="h-8 w-8 rounded-full bg-line" aria-hidden="true" />
        ) : isReady ? (
          <>
            <span className="hidden font-medium sm:inline">{me?.name}</span>
            <UserButton />
          </>
        ) : (
          <SignInButton mode="modal">
            <button
              type="button"
              className="min-h-12 cursor-pointer text-lg font-semibold hover:text-brand"
            >
              Sign in
            </button>
          </SignInButton>
        )}
      </div>
    </header>
  );
}