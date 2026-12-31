import { SignIn } from "@clerk/nextjs";
import { Suspense } from "react";
import { BRAND } from "@/lib/brand";

export default function SignInPage() {
  return (
    <div className="home-shell page-fit flex items-center justify-center bg-[#0b0c10] px-4">
      <div className="relative z-10 max-h-full w-full max-w-md overflow-y-auto scroll-thin py-4">
        <h1 className="mb-3 text-center text-lg font-semibold tracking-tight text-white">
          Sign in to {BRAND.name}
        </h1>
        <Suspense>
          <SignIn
            appearance={{
              elements: {
                headerTitle: "hidden",
                headerSubtitle: "hidden",
              },
            }}
          />
        </Suspense>
      </div>
    </div>
  );
}
