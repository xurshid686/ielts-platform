import { cache } from "react";

// Keep server-rendered prices consistent throughout a single request.
export const offerTime = cache(() => Date.now());
