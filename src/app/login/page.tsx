import { redirect } from "next/navigation";
import { signIn } from "@/app/auth/actions";
import { NavBrand } from "@/components/NavBrand";
import { createClient } from "@/lib/supabase/server";

export const dynamic = "force-dynamic";

export default async function LoginPage({
  searchParams,
}: {
  searchParams: Promise<{ error?: string }>;
}) {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (user) {
    redirect("/");
  }

  const params = await searchParams;

  return (
    <main className="shell">
      <section className="panel stack" style={{ maxWidth: 460, margin: "60px auto" }}>
        <div className="stack">
          <NavBrand />
          <p>Sign in to augment your thinking with multiple model perspectives.</p>
        </div>
        <form action={signIn} className="stack">
          <label>
            Email
            <input name="email" type="email" autoComplete="email" required />
          </label>
          <label>
            Password
            <input name="password" type="password" autoComplete="current-password" required />
          </label>
          {params.error ? <p className="error">{params.error}</p> : null}
          <button type="submit">Sign in</button>
        </form>
      </section>
    </main>
  );
}
