import type { NextRequest } from "next/server";
import { finishSignIn } from "@/lib/provider-sign-in";

export const GET = (request: NextRequest) =>
  finishSignIn("google", request, request.nextUrl.searchParams);
