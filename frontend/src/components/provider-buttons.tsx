import { getClientId } from "@/lib/session";

/** Shows a button for each provider that is configured on the API. */
export async function ProviderButtons() {
  const [google, apple] = await Promise.all([
    getClientId("google"),
    getClientId("apple"),
  ]);
  if (!google && !apple) return null;

  // Plain links, because a prefetch would start a sign-in. Colours follow each company's branding rules.
  return (
    <>
      <div className="flex items-center gap-3 text-sm text-muted">
        <hr className="grow border-line" />
        or
        <hr className="grow border-line" />
      </div>
      {google && (
        <a
          href="/auth/google"
          className="btn gap-2.5 border border-[#747775] bg-white text-[#1f1f1f] hover:bg-[#f7f7f7]"
        >
          <svg aria-hidden viewBox="0 0 48 48" className="size-5">
            <path fill="#EA4335" d="M24 9.5c3.540 0 6.710 1.220 9.210 3.600l6.850-6.850C35.900 2.380 30.470 0 24 0 14.620 0 6.510 5.380 2.560 13.220l7.980 6.190C12.430 13.720 17.740 9.500 24 9.500z" />
            <path fill="#4285F4" d="M46.980 24.550c0-1.570-.15-3.090-.38-4.550H24v9.020h12.940c-.58 2.960-2.260 5.480-4.780 7.180l7.730 6c4.510-4.180 7.090-10.360 7.090-17.650z" />
            <path fill="#FBBC05" d="M10.530 28.590c-.48-1.450-.76-2.990-.76-4.590s.27-3.140.76-4.590l-7.980-6.190C.92 16.460 0 20.120 0 24c0 3.880.92 7.540 2.560 10.780l7.970-6.190z" />
            <path fill="#34A853" d="M24 48c6.480 0 11.930-2.130 15.890-5.810l-7.730-6c-2.150 1.450-4.920 2.300-8.160 2.300-6.260 0-11.570-4.220-13.470-9.910l-7.980 6.190C6.510 42.620 14.620 48 24 48z" />
          </svg>
          Continue with Google
        </a>
      )}
      {apple && (
        <a
          href="/auth/apple"
          className="btn gap-2.5 border border-black bg-black text-white hover:bg-[#1f1f1f]"
        >
          <svg aria-hidden viewBox="0 0 24 24" className="size-5 fill-current">
            <path d="M12.152 6.896c-.948 0-2.415-1.078-3.96-1.040-2.040.027-3.910 1.183-4.961 3.014-2.117 3.675-.546 9.103 1.519 12.090 1.013 1.454 2.208 3.090 3.792 3.039 1.520-.065 2.090-.987 3.935-.987 1.831 0 2.350.987 3.960.948 1.637-.026 2.676-1.480 3.676-2.948 1.156-1.688 1.636-3.325 1.662-3.415-.039-.013-3.182-1.221-3.220-4.857-.026-3.040 2.480-4.494 2.597-4.559-1.429-2.090-3.623-2.324-4.390-2.376-2-.156-3.675 1.090-4.610 1.090zM15.530 3.830c.843-1.012 1.400-2.427 1.245-3.830-1.207.052-2.662.805-3.532 1.818-.780.896-1.454 2.338-1.273 3.714 1.338.104 2.715-.688 3.559-1.701" />
          </svg>
          Continue with Apple
        </a>
      )}
    </>
  );
}
