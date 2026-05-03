import { AppShell } from "@/components/AppShell";
import { requireUser } from "@/lib/auth";

export const dynamic = "force-dynamic";

export default async function AboutPage() {
  const { user } = await requireUser();

  return (
    <AppShell active="about" userEmail={user.email}>
      <div className="stack about-page">
        <section className="panel stack">
          <div>
            <h1>About Parallex</h1>
            <p>
              Parallex is a small experiment in augmented thinking: a way to send one question through
              multiple model perspectives, compare what they see, and synthesize something stronger than a
              single answer.
            </p>
          </div>
        </section>

        <section className="panel stack">
          <h2>Why the Name</h2>
          <p>
            The name comes from parallax: the shift in what you see when you look from more than one
            position. One model gives you one angle. Several models, each with a different role, can reveal
            depth, contradiction, blind spots, and possibilities that a single answer may flatten.
          </p>
          <p>
            Parallex keeps that idea but makes it feel a little more like a future-mythic instrument: a lens
            for inquiry, not just another chat box.
          </p>
        </section>

        <section className="grid about-grid">
          <article className="card stack">
            <h2>Intent</h2>
            <p>
              The intent is to make model work less brittle. Instead of trusting one model&apos;s framing, an
              inquiry can pass through an assembly of expert roles: refinement, independent execution,
              critical review, and synthesis.
            </p>
          </article>
          <article className="card stack">
            <h2>Outcome</h2>
            <p>
              The desired outcome is a better final response and a visible reasoning trail. You can inspect
              the refined prompt, executor responses, reviewer critique, and synthesis rather than losing the
              process behind the answer.
            </p>
          </article>
        </section>

        <section className="panel stack">
          <h2>How It Thinks</h2>
          <div className="table-list">
            <div className="about-thinks-row data-heading">
              <span>Stage</span>
              <span>Purpose</span>
            </div>
            <div className="card about-thinks-row">
              <strong>Refinement</strong>
              <p>Clarifies the question before the assembly answers it.</p>
            </div>
            <div className="card about-thinks-row">
              <strong>Execution</strong>
              <p>Asks multiple models to answer independently from different strengths.</p>
            </div>
            <div className="card about-thinks-row">
              <strong>Review</strong>
              <p>Looks critically at strengths, mistakes, blind spots, and missing context.</p>
            </div>
            <div className="card about-thinks-row">
              <strong>Synthesis</strong>
              <p>Weaves the best material into one useful final response.</p>
            </div>
          </div>
        </section>
      </div>
    </AppShell>
  );
}
