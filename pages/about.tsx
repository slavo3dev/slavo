import type { NextPage } from "next";
import Image from "next/image";
import Link from "next/link";
import { ArrowUpRight } from "lucide-react";
import { HeadBasePage } from "@components";

const About: NextPage = () => {
  return (
    <>
      <HeadBasePage
        title="About Slavo | Learn. Practice. Build. Grow."
        description="Meet Slavo Popovic and learn how his path into software engineering shaped Slavo.io's practical approach to learning."
      />
      <main className="bg-white text-primary">
        <section aria-labelledby="about-heading" className="bg-subtle px-6 py-14 sm:py-20 lg:px-8">
          <div className="mx-auto grid max-w-7xl items-center gap-10 md:grid-cols-[1.2fr_0.8fr] lg:gap-16">
            <div className="max-w-3xl">
              <p className="text-xs font-bold uppercase tracking-[0.16em] text-primary">About Slavo</p>
              <h1 id="about-heading" className="mt-4 font-serif text-4xl font-normal leading-tight text-primary sm:text-5xl">
                I learned to code between two full-time jobs.
              </h1>
              <p className="mt-5 max-w-2xl text-lg leading-8 text-secondary">
                That experience changed how I think about learning: make it focused, make it practical, and make it possible to keep going.
              </p>
              <div className="mt-8 flex flex-wrap gap-3">
                <Link href="/learn" className="inline-flex min-h-12 items-center justify-center gap-2 rounded-md bg-primary px-5 py-3 text-sm font-semibold text-white hover:bg-charcoal focus:outline-none focus-visible:ring-2 focus-visible:ring-functional focus-visible:ring-offset-2">
                  Explore learning paths <ArrowUpRight className="h-4 w-4" aria-hidden="true" />
                </Link>
                <Link href="/contact" className="inline-flex min-h-12 items-center justify-center rounded-md border border-border bg-white px-5 py-3 text-sm font-semibold text-primary hover:bg-subtle focus:outline-none focus-visible:ring-2 focus-visible:ring-functional focus-visible:ring-offset-2">
                  Get in touch
                </Link>
              </div>
            </div>
            <div className="mx-auto w-full max-w-sm">
              <Image
                src="/images/profile/profile-image.png"
                alt="Illustrated portrait of Slavo Popovic"
                width={400}
                height={400}
                priority
                className="h-auto w-full"
              />
            </div>
          </div>
        </section>

        <section aria-labelledby="story-heading" className="px-6 py-14 sm:py-20 lg:px-8">
          <div className="mx-auto grid max-w-7xl gap-6 border-t border-border pt-8 md:grid-cols-[0.7fr_1.3fr] md:gap-12">
            <p className="text-xs font-bold uppercase tracking-[0.16em] text-primary">My learning story</p>
            <div className="max-w-3xl">
              <h2 id="story-heading" className="font-serif text-3xl font-normal text-primary sm:text-4xl">Small sessions led to a new career.</h2>
              <p className="mt-5 leading-7 text-secondary">
                While working as a pool service technician by day and a valet at night, I was looking for a way into software engineering that could fit around real life. Short, focused study sessions and spaced repetition helped me keep learning without waiting for a perfect schedule.
              </p>
              <p className="mt-4 leading-7 text-secondary">
                That path led to a senior software engineering role and recognition at a Miami hackathon. It also gave me a lasting conviction: meaningful progress comes from learning in small steps, practicing with intention, and applying what you know.
              </p>
              <Link href="/blog/sf-slavo-learning-life" className="mt-6 inline-flex items-center gap-2 text-sm font-semibold text-primary hover:text-primary">
                Read my full learning story <ArrowUpRight className="h-4 w-4" aria-hidden="true" />
              </Link>
            </div>
          </div>
        </section>

        <section aria-labelledby="mission-heading" className="bg-primary px-6 py-14 text-white sm:py-16 lg:px-8">
          <div className="mx-auto grid max-w-7xl gap-8 md:grid-cols-[0.7fr_1.3fr] md:gap-12">
            <p className="text-xs font-bold uppercase tracking-[0.16em] text-border">What I’m building</p>
            <div className="max-w-3xl">
              <h2 id="mission-heading" className="text-3xl text-white sm:text-4xl">A place to learn, practice, build, and grow.</h2>
              <p className="mt-5 leading-7 text-border">
                Slavo.io is a founder-led learning and builder community for AI, technology, and practical skills. I’m shaping it around focused lessons, deliberate practice, real projects, and a community where sharing progress is always optional.
              </p>
              <Link href="/porch" className="mt-6 inline-flex items-center gap-2 text-sm font-semibold text-white underline decoration-muted underline-offset-4 hover:text-border">
                Visit the Porch community <ArrowUpRight className="h-4 w-4" aria-hidden="true" />
              </Link>
            </div>
          </div>
        </section>
      </main>
    </>
  );
};

export default About;
