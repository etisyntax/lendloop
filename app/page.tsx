import Image from "next/image";
import Link from "next/link";
import hedge from "@/public/home/hedge.webp";
import neighbours from "@/public/home/neighbours.webp";
import toolwall from "@/public/home/toolwall.webp";
import Logo from "./components/Logo";
import TopBar from "./components/TopBar";
import AvailableTools from "./components/home/AvailableTools";
import StartButton from "./components/home/StartButton";

const STEPS = [
  { title: "Ask for it", text: "Pick a tool and the days you need it." },
  { title: "Wait for a yes", text: "The owner says yes or no. You get a message." },
  { title: "Bring it back", text: "Keep it up to 30 days. We remind you if it is late." },
];

const QUESTIONS = [
  {
    topic: "Borrowing",
    items: [
      {
        q: "How do I ask for a tool?",
        a: "Sign in, open the tool and choose your dates. The owner gets a message straight away, and you can follow the answer under My requests.",
      },
      {
        q: "How long can I keep it?",
        a: "Up to 30 days at a time. You choose the first and last day, and the owner sees both before saying yes. If someone else already has the tool on those days, you will need to pick others.",
      },
      {
        q: "Does it cost anything?",
        a: "No. Neighbours lend to each other for free and LendLoop takes no payment. If a job uses something up, like petrol or sandpaper, agree with the owner on who buys it.",
      },
      {
        q: "What if I change my mind?",
        a: "You can cancel while you are waiting for an answer. The owner will see that you no longer need the tool, so nobody is left holding it for you.",
      },
    ],
  },
  {
    topic: "Lending",
    items: [
      {
        q: "Can I say no to someone?",
        a: "Yes. Every request waits for your answer, and nothing is booked until you approve it. You can decline without giving a reason.",
      },
      {
        q: "What if my tool comes back late?",
        a: "The borrower gets a reminder every day until you mark the tool as returned. You can see each reminder on the loan, so you never have to send that awkward message yourself.",
      },
      {
        q: "What if something breaks?",
        a: "Talk to each other first. Look the tool over together when you hand it over, and use the condition on the listing as your starting point. LendLoop does not pay for repairs, so agree on this before you lend.",
      },
      {
        q: "Who can see my name?",
        a: "Only people who are signed in. Anyone else visiting this page sees the tool and its category, never who owns it. Other neighbours never see your email address.",
      },
    ],
  },
];

const FOOTER_LINKS = [
  { href: "/#tools", label: "Tools" },
  { href: "/#how", label: "How it works" },
  { href: "/#questions", label: "Questions" },
  { href: "/credits", label: "Photo credits" },
];

// Same side margins for every section
const WIDTH = "mx-auto max-w-360 px-5 md:px-14";
const HEADING = "text-3xl leading-[1.1] font-bold tracking-tight md:text-[38px]";

export default function Home() {
  return (
    <>
      <TopBar />

      <main>
        <section
          className={`${WIDTH} grid items-center gap-7 pt-3 lg:grid-cols-[1fr_1.08fr] lg:gap-16`}
        >
          <div>
            <h1 className="text-[42px] leading-[1.03] font-bold tracking-[-0.03em] md:text-6xl xl:text-[68px]">
              Borrow what you need. Lend what you don&apos;t.
            </h1>
            <p className="mt-4 mb-6 max-w-[460px] text-[19px] leading-normal text-muted md:mt-5 md:mb-8 md:text-[22px]">
              Your neighbours have the drill, the ladder and the tent. Ask to borrow them, free.
            </p>
            <StartButton
              visitorLabel="Sign in to lend or borrow"
              memberLabel="Browse tools"
              memberHref="/dashboard"
            />
          </div>
          <Image
            src={hedge}
            alt="Someone trimming a hedge with a cordless trimmer"
            priority
            sizes="(min-width: 1024px) 50vw, 100vw"
            className="h-[290px] w-full rounded-lg object-cover object-[30%_50%] md:h-[520px]"
          />
        </section>

        <section id="tools" className={`${WIDTH} scroll-mt-4 pt-11 pb-12 md:pt-20 md:pb-22`}>
          <h2 className={HEADING}>Available now</h2>
          <AvailableTools />
        </section>

        <section
          id="how"
          className={`${WIDTH} grid scroll-mt-4 items-center gap-7 pb-13 md:pb-26 lg:grid-cols-[1.25fr_1fr] lg:gap-18`}
        >
          <Image
            src={neighbours}
            alt="People fixing things together at a table covered in tools"
            sizes="(min-width: 1024px) 55vw, 100vw"
            className="h-[270px] w-full rounded-lg object-cover md:h-[500px]"
          />
          <div>
            <h2 className={HEADING}>How it works</h2>
            <ol className="mt-4 md:mt-6">
              {STEPS.map((step) => (
                <li key={step.title} className="border-t border-line py-4 md:py-6">
                  <h3 className="text-xl font-semibold md:text-2xl">{step.title}</h3>
                  <p className="mt-1 text-[17px] text-muted md:text-lg">{step.text}</p>
                </li>
              ))}
            </ol>
          </div>
        </section>

        <section className="grid bg-brand text-white lg:grid-cols-[1fr_1.1fr]">
          <div className="self-center px-5 py-11 md:px-14 md:py-18">
            <h2 className="max-w-[480px] text-3xl leading-[1.1] font-bold tracking-tight text-balance md:text-[46px]">
              Got tools sitting at home?
            </h2>
            <p className="mt-3.5 mb-6 text-lg md:text-xl">Put one up. You choose who borrows it.</p>
            <StartButton
              visitorLabel="Lend a tool"
              memberLabel="Lend a tool"
              memberHref="/dashboard/listings"
              look="white"
            />
          </div>
          <Image
            src={toolwall}
            alt="A wall of hand tools at a tool lending library"
            sizes="(min-width: 1024px) 52vw, 100vw"
            className="h-[260px] w-full object-cover md:h-[440px]"
          />
        </section>

        <section id="questions" className={`${WIDTH} scroll-mt-4 py-13 md:py-24`}>
          <h2 className={HEADING}>Questions</h2>
          <div className="mt-6 grid items-start gap-9 md:mt-9 lg:grid-cols-2 lg:gap-18">
            {QUESTIONS.map((group) => (
              <div key={group.topic}>
                <h3 className="mb-3.5 text-xl font-semibold text-brand md:text-2xl">
                  {group.topic}
                </h3>
                {group.items.map((item, i) => (
                  <details key={item.q} open={i === 0} className="group border-t border-line">
                    <summary className="flex min-h-16 cursor-pointer list-none items-center justify-between gap-4 text-lg font-semibold md:text-xl [&::-webkit-details-marker]:hidden">
                      {item.q}
                      <svg
                        width="16"
                        height="16"
                        viewBox="0 0 16 16"
                        fill="none"
                        aria-hidden="true"
                        className="flex-none group-open:rotate-180"
                      >
                        <path
                          d="M3 6l5 5 5-5"
                          stroke="currentColor"
                          strokeWidth="2"
                          strokeLinecap="round"
                          strokeLinejoin="round"
                        />
                      </svg>
                    </summary>
                    <p className="pr-8 pb-6 text-[17px] leading-[1.55] text-muted md:text-lg">
                      {item.a}
                    </p>
                  </details>
                ))}
              </div>
            ))}
          </div>
        </section>
      </main>

      <footer className="border-t border-line">
        <div className={`${WIDTH} py-8`}>
          <div className="flex flex-wrap items-center justify-between gap-x-8 gap-y-2">
            <Logo />
            <nav aria-label="Footer" className="flex flex-wrap gap-x-7">
              {FOOTER_LINKS.map((link) => (
                <Link
                  key={link.href}
                  href={link.href}
                  className="inline-flex min-h-11 items-center text-[17px] font-medium hover:text-brand"
                >
                  {link.label}
                </Link>
              ))}
            </nav>
          </div>
        </div>
      </footer>
    </>
  );
}