import Image, { type StaticImageData } from "next/image";
import type { Category } from "@/app/lib/labels";
import drill from "@/public/home/drill.webp";
import hammer from "@/public/home/hammer.webp";
import ladder from "@/public/home/ladder.webp";
import mixer from "@/public/home/mixer.webp";
import saw from "@/public/home/saw.webp";
import spade from "@/public/home/spade.webp";
import stove from "@/public/home/stove.webp";
import tent from "@/public/home/tent.webp";
import trimmer from "@/public/home/trimmer.webp";
import washer from "@/public/home/washer.webp";
import wheelbarrow from "@/public/home/wheelbarrow.webp";

type Picture = { src: StaticImageData; tile: string };

// Tools with a photo of their own, matched by a word in the name
const NAMED_PICTURES: { word: RegExp; picture: Picture }[] = [
  { word: /ladder/i, picture: { src: ladder, tile: "bg-[#E9E1D3]" } },
  { word: /spade|shovel/i, picture: { src: spade, tile: "bg-[#D8E6EE]" } },
  { word: /wheelbarrow/i, picture: { src: wheelbarrow, tile: "bg-[#F2DDB4]" } },
  { word: /stove/i, picture: { src: stove, tile: "bg-[#CFE0E6]" } },
  { word: /hammer(?! drill)/i, picture: { src: hammer, tile: "bg-[#E6DCEA]" } },
];

// Everything else uses the photo for its category
const CATEGORY_PICTURES: Record<Category, Picture> = {
  "power-tools": { src: drill, tile: "bg-[#CFE0E6]" },
  "hand-tools": { src: saw, tile: "bg-[#D9DCCB]" },
  garden: { src: trimmer, tile: "bg-[#F3D3CB]" },
  kitchen: { src: mixer, tile: "bg-[#F2DDB4]" },
  camping: { src: tent, tile: "bg-[#C9DDC8]" },
  cleaning: { src: washer, tile: "bg-[#C5D3EA]" },
  other: { src: ladder, tile: "bg-[#E9E1D3]" },
};

// The photo shows the kind of tool, not the owner's exact one
export default function ToolPhoto({
  name,
  category,
  sizes = "(min-width: 768px) 25vw, 50vw",
  faded = false,
}: {
  name: string;
  category: Category;
  sizes?: string;
  faded?: boolean;
}) {
  const named = NAMED_PICTURES.find(({ word }) => word.test(name));
  const picture = named?.picture ?? CATEGORY_PICTURES[category];
  return (
    <div className={`relative aspect-4/3 rounded-lg ${picture.tile}`}>
      <Image
        src={picture.src}
        alt=""
        fill
        sizes={sizes}
        className={`object-contain p-[8%] drop-shadow-lg ${faded ? "opacity-40" : ""}`}
      />
    </div>
  );
}