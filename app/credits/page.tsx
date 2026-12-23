import type { Metadata } from "next";
import TopBar from "../components/TopBar";

export const metadata: Metadata = { title: "Photo credits | LendLoop" };

const FILE = "https://commons.wikimedia.org/wiki/File:";
const LICENCE = "https://creativecommons.org/licenses/";

// These licences ask us to name the photographer and link the licence
const CREDITS = [
  { photo: "Neighbours at a table", by: "Ilvy Njiokiktjien", href: `${FILE}Repair_Cafe_by_Ilvy_Njiokiktjien.jpg`, licence: "CC BY-SA 3.0", terms: `${LICENCE}by-sa/3.0/` },
  { photo: "Hedge trimming", by: "Mark Hunter", licence: "CC BY 2.0", terms: `${LICENCE}by/2.0/` },
  { photo: "Stand mixer", by: "BenFrantzDale", licence: "CC BY-SA 2.0", terms: `${LICENCE}by-sa/2.0/` },
  { photo: "Camping stove", by: "Mikael Korpela", href: `${FILE}Primus_stove.jpg`, licence: "CC BY-SA 3.0", terms: `${LICENCE}by-sa/3.0/` },
  { photo: "Hammer", by: "Malene Thyssen", href: `${FILE}Hammer2.jpg`, licence: "CC BY-SA 3.0", terms: `${LICENCE}by-sa/3.0/` },
  { photo: "Wheelbarrow", by: "AgainErick", licence: "CC BY-SA 4.0", terms: `${LICENCE}by-sa/4.0/` },
  { photo: "Step ladder", by: "Amin", licence: "CC BY-SA 4.0", terms: `${LICENCE}by-sa/4.0/` },
  { photo: "Spade", by: "Herba Holo", licence: "CC BY-SA 4.0", terms: `${LICENCE}by-sa/4.0/` },
];

export default function CreditsPage() {
  return (
    <>
      <TopBar />
      <main className="mx-auto max-w-360 px-5 pt-6 pb-20 md:px-14">
        <h1 className="text-3xl font-bold tracking-tight md:text-[38px]">Photo credits</h1>
        <p className="mt-3 text-lg text-muted">
          From Wikimedia Commons. We cropped them or cut out the background.
        </p>
        <ul className="mt-8 max-w-2xl">
          {CREDITS.map((credit) => (
            <li
              key={credit.photo}
              className="flex flex-wrap justify-between gap-x-6 border-t border-line py-4"
            >
              <span>
                {credit.href ? (
                  <a href={credit.href} className="font-semibold underline">
                    {credit.photo}
                  </a>
                ) : (
                  <span className="font-semibold">{credit.photo}</span>
                )}{" "}
                by {credit.by}
              </span>
              <a href={credit.terms} className="text-muted underline">
                {credit.licence}
              </a>
            </li>
          ))}
        </ul>
      </main>
    </>
  );
}