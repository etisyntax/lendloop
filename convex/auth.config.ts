// Tells Convex which sign-in provider to trust, and how to check its tokens.
export default {
  providers: [
    {
      // Where Clerk publishes the keys used to verify tokens.
      // Read from the Convex deployment's environment variables, not from code.
      domain: process.env.CLERK_FRONTEND_API_URL!,
      // Only accept tokens stamped "aud: convex" (the integration we just turned on).
      applicationID: "convex",
    },
  ],
};