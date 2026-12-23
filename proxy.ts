import { clerkMiddleware, createRouteMatcher } from "@clerk/nextjs/server";

// Pages that only signed-in users can open.
// The public home page ("/") is not listed, so anyone can view it.
const isProtectedRoute = createRouteMatcher(["/dashboard(.*)", "/admin(.*)"]);

export default clerkMiddleware(async (auth, req) => {
  if (isProtectedRoute(req)) {
    // Not signed in? Send them to sign in first.
    await auth.protect();
  }
});

export const config = {
  matcher: [
    // Skip Next.js internals and static files like images and fonts
    "/((?!_next|[^?]*\\.(?:html?|css|js(?!on)|jpe?g|webp|png|gif|svg|ttf|woff2?|ico|csv|docx?|xlsx?|zip|webmanifest)).*)",
    // Always run for Clerk's own routes
    "/__clerk/:path*",
    // Always run for API routes
    "/(api|trpc)(.*)",
  ],
};