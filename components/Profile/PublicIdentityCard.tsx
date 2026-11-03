import { FormEvent, useEffect, useState } from "react";
import { authFetch } from "lib/auth/client";
import { Button, Card, Checkbox, Input } from "components/ui";
import { parseUsername, USERNAME_HINT, type PublicIdentity } from "lib/profile/publicIdentity";

/**
 * Lets a signed-in learner choose how they appear on the Porch and in comments: a username
 * (else the part of their email before the @) and, if they want, their email so other
 * learners can reach them.
 */
export function PublicIdentityCard() {
  const [identity, setIdentity] = useState<PublicIdentity | null>(null);
  const [username, setUsername] = useState("");
  const [shareEmail, setShareEmail] = useState(false);
  const [status, setStatus] = useState<"loading" | "ready" | "saving" | "unavailable">("loading");
  const [error, setError] = useState<string | null>(null);
  const [saved, setSaved] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    authFetch("/api/profile/public")
      .then(async (response) => {
        if (!response.ok) throw new Error(String(response.status));
        const data = (await response.json()) as PublicIdentity;
        if (!active) return;
        setIdentity(data);
        setUsername(data.username ?? "");
        setShareEmail(data.shareEmail);
        setStatus("ready");
      })
      .catch(() => active && setStatus("unavailable"));
    return () => {
      active = false;
    };
  }, []);

  const save = async (event: FormEvent) => {
    event.preventDefault();
    setSaved(null);
    if (parseUsername(username) === undefined) {
      setError(`Choose a username of ${USERNAME_HINT}`);
      return;
    }
    setError(null);
    setStatus("saving");
    try {
      const response = await authFetch("/api/profile/public", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ username: username.trim(), shareEmail }),
      });
      const data = await response.json();
      if (!response.ok) {
        setError(data?.message ?? "Your profile was not saved. Please try again.");
      } else {
        setIdentity(data as PublicIdentity);
        setUsername((data as PublicIdentity).username ?? "");
        setSaved("Saved. New and existing posts and comments show this.");
      }
    } catch {
      setError("Your profile was not saved. Please try again.");
    } finally {
      setStatus("ready");
    }
  };

  return (
    <Card className="mt-10" padding="md">
      <h2 className="text-lg font-semibold text-primary" id="public-identity-heading">
        How you appear on the Porch
      </h2>
      {status === "loading" ? (
        <p role="status" className="mt-3 text-sm text-muted">Loading your profile…</p>
      ) : status === "unavailable" ? (
        <p role="status" className="mt-3 text-sm text-danger">Your profile can't be loaded right now. Please try again later.</p>
      ) : (
        <form className="mt-4 space-y-5" onSubmit={save} aria-labelledby="public-identity-heading" noValidate>
          <p className="text-sm text-secondary">
            Posts and comments show your username. Without one, they show{" "}
            <span className="font-semibold text-primary">{identity?.username ? "your username" : identity?.displayName ?? "the start of your email"}</span>
            {identity?.username ? "" : ", the part of your email before the @"}.
          </p>
          <Input
            id="public-username"
            label="Username"
            hint={`Optional. ${USERNAME_HINT} Leave empty to use the start of your email.`}
            error={error ?? undefined}
            value={username}
            maxLength={30}
            autoComplete="username"
            autoCapitalize="none"
            spellCheck={false}
            onChange={(event) => setUsername(event.target.value)}
          />
          <Checkbox
            id="public-share-email"
            label="Show my email on my posts and comments"
            description="Other learners can then contact you. Anyone visiting the Porch can see it."
            checked={shareEmail}
            onChange={(event) => setShareEmail(event.target.checked)}
          />
          <div className="flex flex-wrap items-center gap-3">
            <Button type="submit" variant="primary" size="sm" disabled={status === "saving"}>
              {status === "saving" ? "Saving…" : "Save"}
            </Button>
            {saved ? (
              <p role="status" className="text-sm text-success">
                {saved}
              </p>
            ) : null}
          </div>
        </form>
      )}
    </Card>
  );
}
