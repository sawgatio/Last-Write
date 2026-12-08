import { Suspense } from "react";
import { SignUp } from "@clerk/nextjs";

export const instant = false;

export default function SignUpPage() {
  return (
    <div className="flex min-h-screen items-center justify-center">
      <Suspense fallback={<div>Loading sign-in...</div>}>
        <SignUp />
      </Suspense>
    </div>
  );
}