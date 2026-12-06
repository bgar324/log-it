import { redirect } from "next/navigation";
import { getSessionUser } from "@/lib/auth";
import { AuthForms } from "./auth/auth-forms";
import { AuthScreen } from "./auth/auth-screen";

export default async function Home({
  searchParams,
}: {
  searchParams: Promise<{ mode?: string; error?: string }>;
}) {
  const [{ mode, error }, user] = await Promise.all([searchParams, getSessionUser()]);
  if (user) redirect("/dashboard");

  const authMode = mode === "register" ? "register" : "signin";

  return (
    <AuthScreen mode={authMode}>
      <div>
        <h1 className="title">logit</h1>

        <p className="subtitle">
          A lightweight journal for sets, reps, and progress.
        </p>
      </div>

      <AuthForms mode={authMode} error={error} />
    </AuthScreen>
  );
}
