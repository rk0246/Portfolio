import { dev } from "$app/environment";
import { env } from "$env/dynamic/public";
import posthog from "posthog-js";

export function init() {
  const token = env.PUBLIC_POSTHOG_PROJECT_TOKEN;

  if (!token) {
    if (dev) {
      throw new Error(
        "PUBLIC_POSTHOG_PROJECT_TOKEN variable required by PostHog is missing or un-configured, this causes events to be silently missed. This error stops appearing once PUBLIC_POSTHOG_PROJECT_TOKEN is configured",
      );
    }

    return;
  }

  posthog.init(token, {
    api_host: env.PUBLIC_POSTHOG_HOST,
    capture_exceptions: true,
    logs: {
      serviceName: "portfolio-web",
      environment: dev ? "development" : "production",
    },
  });
}

export function handleError({ error }) {
  if (posthog.__loaded) posthog.captureException(error);
}
