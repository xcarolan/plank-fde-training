/** Settings for reading from PostHog's API. */
export type PostHogApiSettings = {
  /** The app host, e.g. https://us.posthog.com (not the i. ingestion host). */
  host: string;
  /** A personal API key; it only ever goes in the Authorization header. */
  apiKey: string;
  projectId: string;
};

export class PostHogApiError extends Error {
  constructor(
    message: string,
    readonly status?: number,
  ) {
    super(message);
    this.name = "PostHogApiError";
  }
}

export type HogQLResult = { columns: string[]; results: unknown[][] };

export type EventDefinition = { name: string; last_seen_at: string | null };

/**
 * A small read-only client for PostHog's API. `fetch` is injectable so tests
 * can stand in for PostHog. Error messages never include the API key.
 */
export function createPostHogClient(
  settings: PostHogApiSettings,
  fetchImpl: typeof fetch = fetch,
) {
  const base = `${settings.host.replace(/\/+$/, "")}/api/projects/${encodeURIComponent(settings.projectId)}`;

  async function request<T>(path: string, init: RequestInit = {}): Promise<T> {
    let response: Response;
    try {
      response = await fetchImpl(`${base}${path}`, {
        ...init,
        headers: {
          Authorization: `Bearer ${settings.apiKey}`,
          "Content-Type": "application/json",
        },
        signal: AbortSignal.timeout(15_000),
      });
    } catch (error) {
      const reason = error instanceof Error ? error.message : String(error);
      throw new PostHogApiError(`Could not reach PostHog: ${reason}`);
    }
    if (!response.ok) {
      const hint =
        response.status === 401 || response.status === 403
          ? " Check the personal API key and its read scopes."
          : response.status === 404
            ? " Check the project id."
            : "";
      throw new PostHogApiError(
        `PostHog answered HTTP ${response.status}.${hint}`,
        response.status,
      );
    }
    return (await response.json()) as T;
  }

  return {
    /** Runs a HogQL query through the query API. */
    async hogql(query: string): Promise<HogQLResult> {
      const body = await request<Partial<HogQLResult>>("/query/", {
        method: "POST",
        body: JSON.stringify({ query: { kind: "HogQLQuery", query } }),
      });
      return { columns: body.columns ?? [], results: body.results ?? [] };
    },

    /** Event names PostHog has seen, optionally filtered by a search term. */
    async eventDefinitions({
      search,
      limit,
    }: {
      search?: string;
      limit: number;
    }): Promise<EventDefinition[]> {
      const params = new URLSearchParams({ limit: String(limit) });
      if (search) params.set("search", search);
      const body = await request<{ results?: EventDefinition[] }>(
        `/event_definitions/?${params}`,
      );
      return (body.results ?? []).map(({ name, last_seen_at }) => ({
        name,
        last_seen_at: last_seen_at ?? null,
      }));
    },
  };
}

export type PostHogClient = ReturnType<typeof createPostHogClient>;
