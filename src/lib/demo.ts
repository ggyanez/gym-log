// Public demo deployment: a second Vercel project built from this same repo
// with DEMO_MODE=1 and its own Turso database full of sample data.
//
// In demo mode there is no password (the API accepts every request and the
// client starts logged in) and /api/demo/reset reseeds the database every
// night, so whatever visitors change lasts a day at most. The real
// deployment never sets DEMO_MODE, so none of this applies there.
// Server-only: the client learns it through AuthProvider's `demo` prop.
export const IS_DEMO = process.env.DEMO_MODE === "1";
