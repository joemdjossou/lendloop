// Convex validates Clerk-issued JWTs (JWT template named "convex").
// CLERK_JWT_ISSUER_DOMAIN is set in the Convex dashboard / `npx convex env set`.
export default {
  providers: [
    {
      domain: process.env.CLERK_JWT_ISSUER_DOMAIN!,
      applicationID: "convex",
    },
  ],
};
