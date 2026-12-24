import type { NextRequest } from "next/server";
import { startSignIn } from "@/lib/provider-sign-in";

export const GET = (request: NextRequest) =>
  startSignIn("google", request, { scope: "openid email profile" });
