import { createElement as h } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { Badge } from "../../components/ui/Badge";
import { Button } from "../../components/ui/Button";
import { Checkbox, RadioGroup } from "../../components/ui/Choice";
import { EmptyState } from "../../components/ui/EmptyState";
import { Input, Select, Textarea } from "../../components/ui/Field";
import { PageHeader } from "../../components/ui/PageHeader";
import { PasswordInput } from "../../components/ui/PasswordInput";
import { ProgressBar, progressPercent } from "../../components/ui/ProgressBar";
import { LoadingStatus, Skeleton } from "../../components/ui/Skeleton";

const html = (element: Parameters<typeof renderToStaticMarkup>[0]) => renderToStaticMarkup(element);

describe("UI primitives accessibility", () => {
  it("buttons default to type=button", () => {
    expect(html(h(Button, { children: "Save" }))).toContain('type="button"');
    expect(html(h(Button, { type: "submit", children: "Send" }))).toContain('type="submit"');
  });

  it("fields link label, hint and error to the control", () => {
    const markup = html(h(Input, { id: "email", label: "Email", hint: "We never share it.", error: "Enter an email." }));
    expect(markup).toContain('for="email"');
    expect(markup).toContain('id="email"');
    expect(markup).toContain('aria-describedby="email-hint email-error"');
    expect(markup).toContain('aria-invalid="true"');
    expect(html(h(Input, { id: "name", label: "Name" }))).not.toContain("aria-describedby");
    expect(html(h(Textarea, { id: "note", label: "Note", hint: "Optional" }))).toContain('aria-describedby="note-hint"');
    const select = html(h(Select, { id: "goal", label: "Goal", placeholder: "Choose…", options: [{ value: "a", label: "A" }] }));
    expect(select).toContain('for="goal"');
    expect(select).toContain('<option value="">Choose…</option>');
  });

  it("radio groups use a fieldset and legend with labelled options", () => {
    const markup = html(h(RadioGroup, { name: "coding", legend: "Coding preference", options: [{ value: "no", label: "No code" }, { value: "yes", label: "Code" }], value: "no", onChange: () => undefined }));
    expect(markup).toContain("<fieldset");
    expect(markup).toContain("<legend");
    expect(markup).toContain('for="radio-coding-no"');
    expect(markup).toMatch(/id="radio-coding-no"[^>]*checked/);
  });

  it("checkboxes have a label", () => {
    const markup = html(h(Checkbox, { id: "agree", label: "I agree", description: "Required" }));
    expect(markup).toContain('for="agree"');
    expect(markup).toContain('aria-describedby="agree-hint"');
  });

  it("progress bars expose their value and name", () => {
    const markup = html(h(ProgressBar, { value: 31, max: 50, label: "Month 1 milestone" }));
    expect(markup).toContain('role="progressbar"');
    expect(markup).toContain('aria-label="Month 1 milestone"');
    expect(markup).toContain('aria-valuenow="62"');
    expect(progressPercent(5, 0)).toBe(0);
    expect(progressPercent(150, 100)).toBe(100);
    expect(progressPercent(-3, 100)).toBe(0);
  });

  it("page headers render exactly one h1", () => {
    const markup = html(h(PageHeader, { title: "Academies", eyebrow: "Learn", description: "All tracks" }));
    expect(markup.match(/<h1/g)).toHaveLength(1);
  });

  it("skeletons are hidden from assistive tech and announce loading separately", () => {
    expect(html(h(Skeleton, null))).toContain('aria-hidden="true"');
    expect(html(h(Skeleton, null))).toContain("motion-safe:animate-pulse");
    expect(html(h(LoadingStatus, { label: "Loading plan" }))).toContain('role="status"');
  });

  it("badges and empty states carry meaning in text", () => {
    expect(html(h(Badge, { tone: "accent" }, "Coming soon"))).toContain("Coming soon");
    const empty = html(h(EmptyState, { title: "No updates yet", description: "Post your first one." }));
    expect(empty).toContain("No updates yet");
  });

  it("password input starts hidden with a labelled show/hide toggle", () => {
    const markup = html(h(PasswordInput, { id: "pw", className: "pl-10 pr-4", placeholder: "Password" }));
    expect(markup).toContain('type="password"');
    expect(markup).toContain('id="pw"');
    expect(markup).toContain('aria-controls="pw"');
    expect(markup).toContain('aria-label="Show password"');
    expect(markup).toContain('aria-pressed="false"');
    expect(markup).toContain('type="button"');
    expect(markup).toContain("!pr-12");
  });
});
