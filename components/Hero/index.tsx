"use client";

import { FC, useContext } from "react";
import Link from "next/link";
import { ArrowRight, Bot, Check, Code2, Globe2, Workflow } from "lucide-react";
import styles from "styles/Homepage.module.css";
import UserInfoContext from "context/UserInfoContext";

const planSteps = [
  { label: "Learn: prompts that actually work", time: "5 min", done: true },
  { label: "Practice: rewrite a campaign brief with AI", time: "10 min", done: true },
  { label: "Build: automate your weekly report", time: "10 min", done: false },
  { label: "Reflect: what will you use tomorrow?", time: "5 min", done: false },
];

const themes = [
  { icon: Bot, label: "AI for every profession" },
  { icon: Code2, label: "Software engineering" },
  { icon: Workflow, label: "Workflow automation" },
  { icon: Globe2, label: "Remote careers" },
];

export const Hero: FC = () => {
  const { userInfo } = useContext(UserInfoContext);

  return (
    <section id="hero" aria-labelledby="hero-heading" className={`${styles.hero} px-6 lg:px-8`}>
      <div className="mx-auto grid max-w-7xl items-center gap-14 pb-20 pt-12 sm:pt-16 lg:grid-cols-[1.2fr_1fr] lg:pb-24">
        <div>
          <p className="inline-flex items-center gap-2 rounded-full border border-border bg-white px-3 py-1.5 text-xs font-semibold uppercase tracking-[0.14em] text-primary">
            <span className="h-2 w-2 rounded-full bg-accent" aria-hidden="true" />
            Never Stop Learning
          </p>

          <h1
            id="hero-heading"
            className={`${styles.heroTitle} mt-6 text-[2.75rem] leading-[1.05] text-primary sm:text-6xl lg:text-[3.6rem] xl:text-[4.1rem]`}
          >
            Master technology.
            <br />
            Build your <span className={styles.highlight}>future</span>.
            <br />
            <span className="text-secondary">Live on your own terms.</span>
          </h1>

          <p className="mt-7 max-w-xl text-lg leading-8 text-secondary">
            <strong className="font-semibold text-primary">Education for the future of work.</strong>{" "}
            Personal learning plans in AI, software, automation and remote careers,
            for developers and non-developers alike. 30 focused minutes a day.
          </p>

          <div className="mt-9 flex flex-col gap-3 sm:flex-row sm:items-center">
            <Link
              href={userInfo ? "/dashboard" : "/learn"}
              className="group inline-flex min-h-[3.25rem] items-center justify-center gap-2 rounded-full bg-primary px-7 text-base font-semibold text-white transition-colors hover:bg-accent focus:outline-none focus-visible:ring-2 focus-visible:ring-functional focus-visible:ring-offset-2"
            >
              {userInfo ? "Continue learning" : "Start learning free"}
              <ArrowRight className="h-4 w-4 transition-transform group-hover:translate-x-0.5" aria-hidden="true" />
            </Link>
            <Link
              href="#learning-paths"
              className="inline-flex min-h-[3.25rem] items-center justify-center gap-2 rounded-full border border-border bg-white px-7 text-base font-semibold text-primary transition-colors hover:border-primary focus:outline-none focus-visible:ring-2 focus-visible:ring-functional focus-visible:ring-offset-2"
            >
              Explore learning paths
            </Link>
          </div>

          <ul className="mt-10 flex list-none flex-wrap gap-2 p-0" aria-label="What you can learn">
            {themes.map(({ icon: Icon, label }) => (
              <li
                key={label}
                className="inline-flex items-center gap-2 rounded-full border border-border bg-white px-3.5 py-2 text-sm text-secondary"
              >
                <Icon className="h-4 w-4 text-accent" aria-hidden="true" />
                {label}
              </li>
            ))}
          </ul>
        </div>

        <div className={`${styles.heroVisual} relative mx-auto w-full`} aria-label="Sample daily learning plan">
          <div className={styles.sessionBoard}>
            <div className={styles.sessionHeader}>
              <span className="inline-flex items-center gap-2">
                <span className="h-1.5 w-1.5 rounded-full bg-glow" aria-hidden="true" />
                Today · Sample plan
              </span>
              <span>30 min</span>
            </div>
            <div className={styles.sessionBody}>
              <div className="flex items-start justify-between gap-4">
                <div>
                  <p className="text-xs font-semibold uppercase tracking-[0.12em] text-muted">Week 2 · Day 3</p>
                  <p className="mt-1 text-lg font-semibold text-primary">AI for Marketing</p>
                </div>
                <span className="rounded-full bg-tint px-3 py-1 text-xs font-semibold text-accent">No code needed</span>
              </div>

              <ol className="m-0 mt-5 list-none p-0">
                {planSteps.map((step) => (
                  <li key={step.label} className={styles.sessionStep}>
                    <span
                      className={`flex h-6 w-6 items-center justify-center rounded-full ${
                        step.done ? "bg-accent text-white" : "border border-border text-muted"
                      }`}
                      aria-label={step.done ? "Done" : "To do"}
                    >
                      {step.done ? <Check className="h-3.5 w-3.5" aria-hidden="true" /> : null}
                    </span>
                    <span className={step.done ? "text-secondary line-through decoration-border" : "font-medium text-primary"}>
                      {step.label}
                    </span>
                    <span className={styles.sessionTime}>{step.time}</span>
                  </li>
                ))}
              </ol>

              <div className="mt-6">
                <div className="flex items-center justify-between text-xs font-semibold text-secondary">
                  <span>Month 1 milestone</span>
                  <span className="text-accent">62%</span>
                </div>
                <div className={`${styles.practiceLine} mt-2`}>
                  <span />
                </div>
              </div>
            </div>
          </div>

          <div className={styles.floatingCard} aria-hidden="true">
            <span className="flex h-9 w-9 items-center justify-center rounded-full bg-tint text-accent">
              <Workflow className="h-4 w-4" />
            </span>
            <span>
              <span className="block text-xs text-muted">This week&apos;s project</span>
              <span className="block text-sm font-semibold text-primary">Automate one workflow</span>
            </span>
          </div>
        </div>
      </div>
    </section>
  );
};
