import { Container, getContainer } from "@cloudflare/containers";
import { isCatalogue, serveCatalogue } from "./catalogue-cache";
import { AI_HOST, askAi } from "./ai";
import { EMAIL_HOST, sendEmails } from "./email";
import { serveImage } from "./images";
import { refuse, type Limits } from "./limit";
import { handleVideo, VIDEO_HOST } from "./video";

export interface Env extends Limits {
  DOTNET_BACKEND: DurableObjectNamespace<DotnetBackend>;
  /** Holds the library's pictures. */
  COURSE_FILES: R2Bucket;
  /** Shrinks large pictures. */
  IMAGES: ImagesBinding;
  /** Cloudflare Email Service, which needs no key. */
  EMAIL: SendEmail;
  /** Writes quizzes and course drafts. */
  AI: Ai;
  /** Holds the videos of paid courses. */
  STREAM: StreamBinding;

  // ASP.NET Core runtime & database
  ASPNETCORE_ENVIRONMENT?: string;
  ConnectionStrings__DefaultConnection?: string;

  // JWT Authentication
  Jwt__Key?: string;
  Jwt__Issuer?: string;
  Jwt__Audience?: string;
  Jwt__ExpiryMinutes?: string;

  // Google sign-in
  OAuth__Google__ClientId?: string;
  OAuth__Google__ClientSecret?: string;

  // Apple sign-in
  OAuth__Apple__TeamID?: string;
  OAuth__Apple__TeamId?: string;
  OAuth__Apple__ClientId?: string;
  OAuth__Apple__KeyId?: string;
  OAuth__Apple__PrivateKey?: string;

  // CORS Allowed Origins
  Cors__AllowedOrigins__0?: string;
  Cors__AllowedOrigins__1?: string;

  // Cloudflare (shared Account ID & global API Token)
  Cloudflare__AccountId?: string;
  Cloudflare__ApiToken?: string;
  Cloudflare__BaseUrl?: string;

  // Cloudflare D1
  Cloudflare__D1__DatabaseId?: string;

  // Cloudflare R2
  Cloudflare__R2__AccessKeyId?: string;
  Cloudflare__R2__SecretAccessKey?: string;
  Cloudflare__R2__BucketName?: string;
  Cloudflare__R2__PublicUrl?: string;

  // Cloudflare Queues
  Cloudflare__Queue__QueueId?: string;
  Cloudflare__Queue__ProducerWorkerUrl?: string;
  Cloudflare__Queue__ProducerSecret?: string;

  // Stripe: a key that starts with sk_test_ or rk_test_, and the webhook's secret
  Stripe__SecretKey?: string;
  Stripe__WebhookSecret?: string;

  // Upstash Redis
  UpstashRedis__ConnectionString?: string;
  UpstashRedis__RestUrl?: string;
  UpstashRedis__RestToken?: string;
  UpstashRedis__InstanceName?: string;
}

const FORWARDED_ENV_KEYS = [
  "ASPNETCORE_ENVIRONMENT",
  "ConnectionStrings__DefaultConnection",
  "Jwt__Key",
  "Jwt__Issuer",
  "Jwt__Audience",
  "Jwt__ExpiryMinutes",
  "OAuth__Google__ClientId",
  "OAuth__Google__ClientSecret",
  // Names are case-sensitive here but not in the API, so accept both spellings.
  "OAuth__Apple__TeamID",
  "OAuth__Apple__TeamId",
  "OAuth__Apple__ClientId",
  "OAuth__Apple__KeyId",
  "OAuth__Apple__PrivateKey",
  "Cors__AllowedOrigins__0",
  "Cors__AllowedOrigins__1",
  "Cloudflare__AccountId",
  "Cloudflare__ApiToken",
  "Cloudflare__BaseUrl",
  "Cloudflare__D1__DatabaseId",
  "Cloudflare__R2__AccessKeyId",
  "Cloudflare__R2__SecretAccessKey",
  "Cloudflare__R2__BucketName",
  "Cloudflare__R2__PublicUrl",
  "Cloudflare__Queue__QueueId",
  "Cloudflare__Queue__ProducerWorkerUrl",
  "Cloudflare__Queue__ProducerSecret",
  "Stripe__SecretKey",
  "Stripe__WebhookSecret",
  "UpstashRedis__ConnectionString",
  "UpstashRedis__RestUrl",
  "UpstashRedis__RestToken",
  "UpstashRedis__InstanceName",
] as const;

function buildContainerEnv(env: Env): Record<string, string> {
  const vars: Record<string, string> = {};

  for (const key of FORWARDED_ENV_KEYS) {
    const value = env[key];
    if (typeof value === "string" && value.length > 0) {
      vars[key] = value;
    }
  }

  return vars;
}

export class DotnetBackend extends Container<Env> {
  defaultPort = 8080;
  sleepAfter = "10m";
  envVars = {
    ...buildContainerEnv(this.env),
    EmailUrl: `http://${EMAIL_HOST}/`,
    AiUrl: `http://${AI_HOST}/`,
    VideoUrl: `http://${VIDEO_HOST}/`,
  };
}

// Assigned here, not as a static field: a field would hide the setter that registers it.
DotnetBackend.outboundByHost = {
  [EMAIL_HOST]: (request: Request, env: unknown) => sendEmails(request, (env as Env).EMAIL),
  [AI_HOST]: (request: Request, env: unknown) => askAi(request, (env as Env).AI),
  [VIDEO_HOST]: (request: Request, env: unknown) => handleVideo(request, (env as Env).STREAM),
};

// The container's requests to these hosts only reach this Worker when it exports this.
export { ContainerProxy } from "@cloudflare/containers";

export default {
  async fetch(request: Request, env: Env, ctx: ExecutionContext): Promise<Response> {
    if (new URL(request.url).hostname === "cdn.edlumio.com") return serveImage(request, env, ctx);

    // Routes requests to the container instance; switch to getRandom(env.DOTNET_BACKEND, 3)
    // when scaling statelessly across multiple container instances.
    const container = getContainer(env.DOTNET_BACKEND);
    const refused = await refuse(request, env);
    if (refused) return refused;

    const answer = isCatalogue(request)
      ? await serveCatalogue(request, ctx, (r) => container.fetch(r))
      : await container.fetch(request);
    const response = new Response(answer.body, answer);
    response.headers.set("Strict-Transport-Security", "max-age=31536000");
    response.headers.set("X-Content-Type-Options", "nosniff");
    // The API only sends data, so nothing in an answer may run or be shown in a frame.
    response.headers.set("Content-Security-Policy", "default-src 'none'; frame-ancestors 'none'");
    // Answers for one person must not stay in a shared cache. The catalogue says for itself that it may.
    if (!response.headers.has("Cache-Control")) response.headers.set("Cache-Control", "no-store");
    return response;
  },
} satisfies ExportedHandler<Env>;
