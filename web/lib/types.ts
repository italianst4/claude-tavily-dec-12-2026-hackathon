// Shared between the browser and the server. No secrets here.

export type Profile = {
  skills: string;
  interests: string;
  budget_usd: number;
  hours_per_week: number;
  risk: string;
  area: string;
};

export type Idea = {
  name: string;
  category: string;
  format: string;
  why_fits: string;
  est_startup_cost_usd: number;
  fit: number;
};

/** An idea plus the server's HMAC over (profile, idea), so /api/analyze only runs ideas this server generated. */
export type SignedIdea = Idea & { sig: string };

export type Part = { score: number; why: string; sources?: string[] };
export type Neighborhood = {
  name: string;
  gap: Part;
  demand: Part;
  fit: Part;
  cost: Part;
  venues: string;
  total: number;
};
export type Source = { title?: string; url: string; snippet?: string };

export type Scores = {
  neighborhoods: Neighborhood[];
  headline: string;
  why_gap: { findings: { text: string; source?: string }[]; so: string };
  cheap_test: {
    neighborhood: string;
    steps: { step: string; source?: string }[];
    go_no_go: string;
    budget: { item: string; usd: number }[];
  };
  caveats: string[];
};

export type Evidence = {
  supply: Record<string, Source[]>;
  neighborhood_context: Record<string, Source[]>;
  demand: Source[];
  why_gap: Source[];
  rules: Source[];
};

export type AnalysisResult = {
  idea: Idea;
  evidence: Evidence;
  scores: Scores;
  ran_at: string;
  from_cache: boolean;
};

export const DEMO_PERSONA: Profile = {
  skills:
    "Home cook. Known on my block for Southern comfort food, peach cobbler and sweet potato pies. " +
    "I've cooked for church events and family reunions of 80+ people. No formal business experience.",
  interests: "Food, feeding my neighborhood, something my kids can help with on weekends",
  budget_usd: 2000,
  hours_per_week: 15,
  risk: "Low: I can't quit my job or sign a lease",
  area: "Detroit's east side",
};
