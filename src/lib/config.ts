import { z } from "zod";

const schema = z.object({
  NETWORK: z.enum(["testnet", "mainnet"]).default("testnet"),
  TATUM_API_KEY: z.string().min(1, "TATUM_API_KEY is required"),
  TATUM_SUI_GRPC_URL: z.string().url(),
  TATUM_REST_URL: z.string().url().default("https://api.tatum.io"),
  MEMWAL_PRIVATE_KEY: z.string().min(1, "MEMWAL_PRIVATE_KEY is required"),
  MEMWAL_ACCOUNT_ID: z.string().min(1, "MEMWAL_ACCOUNT_ID is required"),
  MEMWAL_SERVER_URL: z.string().url(),
  DB_PATH: z.string().default("./data/longcon.db"),
});

export type Config = z.infer<typeof schema>;

let cached: Config | undefined;

/** Fails loudly with every missing variable named; there is no fallback to fake data. */
export function config(): Config {
  if (cached) return cached;
  const parsed = schema.safeParse(process.env);
  if (!parsed.success) {
    const lines = parsed.error.issues.map((i) => `  ${i.path.join(".")}: ${i.message}`);
    throw new Error(`Invalid environment:\n${lines.join("\n")}\nCopy .env.example to .env and fill it in.`);
  }
  cached = parsed.data;
  return cached;
}

export const explorer = {
  tx: (digest: string) => `https://suiscan.xyz/${config().NETWORK}/tx/${digest}`,
  blob: (blobId: string) =>
    config().NETWORK === "mainnet"
      ? `https://walruscan.com/mainnet/blob/${blobId}`
      : `https://walruscan.com/testnet/blob/${blobId}`,
};
