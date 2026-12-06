import { redirect } from "next/navigation";

export default async function AuthPage({
  searchParams,
}: {
  searchParams: Promise<{ mode?: string; error?: string }>;
}) {
  const { mode, error } = await searchParams;
  const query = new URLSearchParams({ mode: mode === "register" ? "register" : "signin" });
  if (typeof error === "string") query.set("error", error);
  redirect(`/?${query}`);
}
