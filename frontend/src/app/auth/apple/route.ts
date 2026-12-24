import type { NextRequest } from "next/server";
import { startSignIn } from "@/lib/provider-sign-in";

// Apple requires form_post when asking for a name or email.
export const GET = (request: NextRequest) =>
  startSignIn("apple", request, {
    scope: "name email",
    response_mode: "form_post",
  });
