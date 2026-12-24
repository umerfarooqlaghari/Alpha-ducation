import type { NextRequest } from "next/server";
import { finishSignIn } from "@/lib/provider-sign-in";

/** Apple sends the name as JSON, and only the first time someone signs in. */
function readName(user: FormDataEntryValue | null) {
  try {
    const { firstName, lastName } = JSON.parse(String(user)).name;
    return [firstName, lastName].filter(Boolean).join(" ");
  } catch {
    return undefined;
  }
}

export async function POST(request: NextRequest) {
  const form = await request.formData();
  return finishSignIn("apple", request, form, readName(form.get("user")));
}
