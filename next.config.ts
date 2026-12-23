import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // Next leaves firebase-admin out of the bundle by default, and on Vercel
  // it then fails to load: jwks-rsa requires jose, which is ESM only, and a
  // file of lru-memoizer's lru-cache isn't copied. Bundled, both work.
  // `next dev` and `next start` don't show this: they see all node_modules.
  transpilePackages: ["firebase-admin", "jwks-rsa", "jose", "lru-memoizer"],
  // Firestore stays out: minified, it can't write whole numbers any more
  // (proto3-json-serializer looks for a class by its name, "Long").
  serverExternalPackages: ["@google-cloud/firestore"],
};

export default nextConfig;
