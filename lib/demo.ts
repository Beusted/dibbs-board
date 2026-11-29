import type { Profile } from "./types";

// A believable vendor persona for the demo: a fastener + packing supplier.
// FSC 5305 (screws/bolts) and 5310 (nuts/washers) are their core classes; the
// two NSNs are specific parts they've quoted before (and auto-expand to their
// FSCs); keywords widen the net to anything named like what they make.
export const DEMO_PROFILE: Profile = {
  nsns: ["5310-01-143-6564", "5305-00-000-0000"],
  fscs: ["5305", "5310", "5330"],
  keywords: ["washer", "bolt", "screw", "nut", "packing"],
};
