# LendLoop

Neighbours lend each other tools they already own. You list a drill, someone asks for it, you say yes and tell them where to pick it up. Emails go out on their own when something changes, and again if a tool comes back late.

**Live site:** https://lendloop-hq.vercel.app

Built with Next.js (App Router), TypeScript, Tailwind, Clerk, Convex and n8n.

## What it does

**Signed out:** see the available tools, by name and category only.

**Signed in:**
- Browse tools and filter by category
- Ask to borrow one for a range of dates
- List, edit and remove your own tools
- Approve, decline or mark a loan as returned
- See which emails went out for each loan

**Admin:** remove any listing, see every loan, and give or remove the Trusted Lender badge.

## How it fits together

```mermaid
flowchart LR
  B[Browser<br/>Next.js on Vercel] -- signed-in calls --> C[Convex<br/>rules and data]
  K[Clerk<br/>sign in] -- identity token --> B
  C -- signed webhook --> N[n8n]
  N -- "signed: claim, overdue, report" --> C
  N --> G[Gmail]
```

- **Every rule lives in Convex.** Pages hide buttons people can't use, but hiding is not security. Each Convex function checks who is calling and what they may do, so calling it directly gets you nowhere.
- **n8n only sends email.** It decides nothing. It asks Convex whether an email should go out, sends it, and reports back.
- **A broken n8n never blocks anyone.** The loan is saved first. The webhook is scheduled in the same transaction and runs afterwards.

| Folder | What is in it |
|---|---|
| `app/` | Pages and components |
| `convex/loans.ts`, `tools.ts`, `users.ts`, `admin.ts` | The rules |
| `convex/automations.ts` | Which emails are due, and what happened to them |
| `convex/http.ts` | The only three addresses n8n can call |
| `convex/signing.ts` | Signing and checking messages |
| `n8n/` | The three exported workflows |

## The automations

| Workflow | Starts when | What it does |
|---|---|---|
| **1. Loan notifications** | A loan is requested, approved, declined, cancelled or returned | Emails the other person |
| **2. Daily late reminders** | 8am and 1pm, Lagos time | Emails anyone whose tool is overdue, at most once a day per loan |
| **3. Failure alert** | Workflow 1 or 2 fails | Emails the admin which step failed and why |

**Never the same email twice.** Each email has its own key, such as `approved:<loan id>` or `overdue:<loan id>:<date>`. n8n must claim that key in Convex before sending, and only one run can hold it. The 1pm reminder run only picks up what failed at 8am.

**When something fails:**

| Problem | What happens |
|---|---|
| n8n is down | Convex tries 4 times, waiting 30 seconds, 2 minutes, then 8 minutes. After that the loan shows that the email failed. |
| Convex doesn't answer n8n | n8n tries 3 times, or 5 times when reporting a result |
| Gmail refuses the email | It is marked as failed in Convex, the admin is alerted, and it is tried again |

## Run it yourself

You need Node 20.9 or newer, Docker, and free Clerk and Convex accounts.

### 1. The app

```bash
git clone https://github.com/etisyntax/lendloop.git
cd lendloop
npm install
```

In Clerk, create an application, then turn on the **Convex** integration. Copy the **Frontend API URL** it shows you.

Copy `.env.example` to `.env.local` and add your two Clerk keys. Then start Convex:

```bash
npx convex dev
```

The first run creates your project and fills in `NEXT_PUBLIC_CONVEX_URL`. It then stops, because `CLERK_FRONTEND_API_URL` is not set yet. Set it, and run it again:

```bash
npx convex env set CLERK_FRONTEND_API_URL https://your-app.clerk.accounts.dev
npx convex dev
```

Leave that running. In a second terminal:

```bash
npm run dev
```

Open http://localhost:3000. To add sample tools, run `npx convex run seed:sampleTools`.

To make yourself an admin, copy your user ID from Clerk, set it, then refresh the page:

```bash
npx convex env set ADMIN_USER_IDS user_xxxxxxxx
```

### 2. n8n

```bash
docker compose up -d
```

Open http://localhost:5678 and create your owner account. Then give n8n a public address, because Convex runs in the cloud and can't reach your laptop:

```bash
docker compose --profile tunnel up -d
docker compose logs tunnel
```

Look for the address ending in `trycloudflare.com`. It changes each time the tunnel restarts. On n8n Cloud you can skip Docker completely.

### 3. Connect the two

Make a secret, and keep it somewhere safe:

```bash
node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"
```

Give it to Convex, along with the address of n8n:

```bash
npx convex env set AUTOMATION_SECRET <the secret>
npx convex env set N8N_WEBHOOK_URL https://<your n8n address>/webhook/lendloop-notification
```

In n8n:

1. Add a **Crypto** credential and paste the same secret into **Hmac Secret**.
2. Add a **Gmail** credential. It only needs permission to send. If you host n8n yourself, this needs your own Google OAuth client, with `http://localhost:5678/rest/oauth2-credential/callback` as its redirect address.
3. Import the three files in `n8n/`.
4. Choose the Crypto credential on every signing step, and the Gmail one on every email step.
5. **In workflow 1, open the webhook step and check that Path is `lendloop-notification`.** n8n replaces it with a random one when you import.
6. In workflows 1 and 2, change `majestic-whale-555.convex.site` to your own Convex address, and `lendloop-hq.vercel.app` to your own site.
7. In workflow 3, change `you@example.com` to your address.
8. In the settings of workflows 1 and 2, set **Error Workflow** to workflow 3.
9. Publish all three.

**Check it:** send n8n a message with no signature. It should answer **401**. A **404** means the path is wrong or the workflow is not published.

```bash
curl -i -X POST https://<your n8n address>/webhook/lendloop-notification -H "Content-Type: application/json" -d "{}"
```

## Settings

| Name | Where | What it is | Secret |
|---|---|---|---|
| `NEXT_PUBLIC_CONVEX_URL` | `.env.local`, Vercel | Convex address | No |
| `NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY` | `.env.local`, Vercel | Clerk public key | No |
| `CLERK_SECRET_KEY` | `.env.local`, Vercel | Clerk private key | **Yes** |
| `CLERK_FRONTEND_API_URL` | Convex | Whose sign-ins to trust | No |
| `ADMIN_USER_IDS` | Convex | Clerk user IDs of admins, separated by commas | No |
| `AUTOMATION_SECRET` | Convex, n8n credential | Signs messages both ways | **Yes** |
| `N8N_WEBHOOK_URL` | Convex | Where notifications are sent | No |

If `AUTOMATION_SECRET` or `N8N_WEBHOOK_URL` is missing, the app still works. It just sends no email.

## Security

- **Signed both ways.** Messages between Convex and n8n carry an HMAC-SHA256 signature over the time and the body. The receiver checks it before reading the message, and refuses anything unsigned, changed or older than 5 minutes.
- **Admins can't be made from inside the app.** The list is in Convex settings and is checked again whenever someone opens the app.
- **The browser is never trusted.** The borrower is always the person signed in, and the lender always comes from the tool itself. Dates, lengths and statuses are checked on the server.
- **No secrets in the repo.** The exported workflows contain no credentials.

## Personal data

| Who | What they get |
|---|---|
| Signed-out visitors | Tool name and category. Nothing about the owner. |
| Signed-in people | Also the owner's name and Trusted Lender badge. Never an email address. |
| Admins | Names and loan dates. No email addresses or pick up notes. |
| n8n | Only what one email needs: the receiver's email address and first name, the other person's name, the tool and the dates |

- **Pick up notes** may hold a home address. Only the two people on the loan can read one. It is never sent to n8n or put in an email, and it is deleted when the tool comes back.
- **Gmail** is connected with permission to send only. n8n can't read the inbox.

## Going to production

The live site is a demo. Before real neighbours use it, I would:

- **Separate the environments.** The demo uses Convex and Clerk in development mode. Production needs its own Convex deployment, a Clerk production instance on its own domain, and its own signing secret.
- **Use a proper email service** with its own domain, instead of a personal Gmail with daily limits.
- **Finish stuck emails.** If n8n dies after claiming an email but before reporting back, that email stays claimed. I chose a missed email over a double one. A small Convex job could flag these for a person to check.
- **Tell borrowers when a listing is removed.** Their pending request is cancelled, but they don't get an email yet.
- **Limit requests per person,** so nobody can flood a neighbour with emails.
- **Set how long data is kept.** n8n keeps each run, including the email address, so old runs should be deleted. The Docker setup deletes them after 7 days. Old loans need a rule too, and people need a way to delete their account.
- **Use local dates.** "Late" is worked out in UTC, which suits Lagos but not every timezone.
- **Load long lists in pages.** Browse stops at 200 tools.
