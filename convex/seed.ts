import { internalMutation } from "./_generated/server";
import type { WithoutSystemFields } from "convex/server";
import type { Doc } from "./_generated/dataModel";

type SampleTool = Pick<
  WithoutSystemFields<Doc<"tools">>,
  "name" | "category" | "condition" | "description"
>;

// Made-up neighbours. example.com is reserved for examples, so no email
// sent to these addresses can ever reach a real person.
const SAMPLE_NEIGHBOURS: { name: string; email: string; tools: SampleTool[] }[] = [
  {
    name: "Amara Obi",
    email: "amara@example.com",
    tools: [
      { name: "Spade", category: "garden", condition: "good", description: "Steel blade with a wooden handle. Please rinse off the soil before you bring it back." },
      { name: "Claw hammer", category: "hand-tools", condition: "worn", description: "Old but solid. Good for hanging pictures and pulling out nails." },
      { name: "Wheelbarrow", category: "garden", condition: "fair", description: "Holds plenty of soil or rubble. The tyre may need some air first." },
    ],
  },
  {
    name: "Daniel Hughes",
    email: "daniel@example.com",
    tools: [
      { name: "Handsaw", category: "hand-tools", condition: "good", description: "Cuts timber and boards cleanly. Comes with a blade cover." },
      { name: "Camping stove", category: "camping", condition: "good", description: "Small burner that screws onto a gas canister. You will need to buy your own gas." },
      { name: "Step ladder", category: "hand-tools", condition: "good", description: "Folds flat and fits in a car. Good for painting and changing bulbs." },
      { name: "Stand mixer", category: "kitchen", condition: "new", description: "Comes with a whisk, a dough hook and a steel bowl. It is heavy, so bring a bag." },
    ],
  },
];

// Fills an empty shelf for local setup. Run it from the terminal:
//   npx convex run seed:sampleTools
// It is an internalMutation, so nobody can call it from the website.
export const sampleTools = internalMutation({
  args: {},
  handler: async (ctx) => {
    let added = 0;

    for (const neighbour of SAMPLE_NEIGHBOURS) {
      // Not a real Clerk ID, so nobody can sign in as this person
      const tokenIdentifier = `sample|${neighbour.email}`;
      const existing = await ctx.db
        .query("users")
        .withIndex("by_token", (q) => q.eq("tokenIdentifier", tokenIdentifier))
        .unique();
      const ownerId =
        existing?._id ??
        (await ctx.db.insert("users", {
          tokenIdentifier,
          name: neighbour.name,
          email: neighbour.email,
          role: "user",
          trustedLender: false,
        }));

      const owned = await ctx.db
        .query("tools")
        .withIndex("by_owner", (q) => q.eq("ownerId", ownerId))
        .collect();

      for (const tool of neighbour.tools) {
        // Safe to run twice: skip what is already there
        if (owned.some((mine) => mine.name === tool.name)) continue;

        // Same counter as real listings, so numbers never clash
        const counter = await ctx.db
          .query("counters")
          .withIndex("by_name", (q) => q.eq("name", "tools"))
          .unique();
        const next = (counter?.value ?? 0) + 1;
        if (counter) await ctx.db.patch(counter._id, { value: next });
        else await ctx.db.insert("counters", { name: "tools", value: next });

        await ctx.db.insert("tools", {
          ...tool,
          ownerId,
          code: `LL-${String(next).padStart(3, "0")}`,
        });
        added++;
      }
    }

    return `Added ${added} tools.`;
  },
});