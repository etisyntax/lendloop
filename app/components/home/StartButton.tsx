"use client";

import Link from "next/link";
import { SignInButton } from "@clerk/nextjs";
import { useConvexAuth } from "convex/react";

const LOOKS = {
  green: "bg-brand text-white hover:bg-brand-dark",
  white: "bg-white text-ink hover:bg-line",
};

// Visitors get Clerk's sign-in box. Members go straight to the page.
export default function StartButton({
  visitorLabel,
  memberLabel,
  memberHref,
  look = "green",
}: {
  visitorLabel: string;
  memberLabel: string;
  memberHref: string;
  look?: keyof typeof LOOKS;
}) {
  const { isAuthenticated, isLoading } = useConvexAuth();
  const className = `inline-flex min-h-[54px] w-full items-center justify-center rounded-lg px-6 text-lg font-semibold sm:w-auto ${LOOKS[look]}`;

  if (isAuthenticated) {
    return (
      <Link href={memberHref} className={className}>
        {memberLabel}
      </Link>
    );
  }

  const button = (
    <button type="button" disabled={isLoading} className={`${className} cursor-pointer`}>
      {visitorLabel}
    </button>
  );

  // Until we know who this is, the button is there but can't be pressed
  return isLoading ? button : <SignInButton mode="modal">{button}</SignInButton>;
}