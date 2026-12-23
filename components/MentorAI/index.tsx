import { FC, useContext } from "react";
import Link from "next/link";
import UserInfoContext from "@/context/UserInfoContext";
import { OpenAI } from "../OpenAI";

// Plain list: react-typing-effect renders React 16 elements, which React 19 refuses (minified error 525),
// and the design system allows no decorative animation.
const EXAMPLE_LINES = [
  "Technical: React / TypeScript / Node / Nest / Django",
  "Learning AI: study plans, prompting, using AI safely at work",
  "Career: roadmap to Senior/Staff, interviews, resumes, portfolios",
] as const;

export const MentorAI: FC = () => {
  const { userInfo } = useContext(UserInfoContext);

  return (
    <section
      className="bg-white text-primary p-6 items-center"
      id="aimentor"
    >
      {userInfo?.email ? (
        <OpenAI />
      ) : (
        <div className="flex flex-wrap items-center mx-auto container">
          <div className="w-full lg:w-1/2 px-3">
            <div className="py-12">
              <div className="max-w-lg lg:max-w-md mx-auto lg:mx-0 mb-8 text-center lg:text-left">
                <h1 className="text-3xl lg:text-5xl mb-4 font-bold font-heading">
                  AI <span className="text-primary">Mentor</span>{" "}
                  for Your Future & Growth
                </h1>

                <p className="text-muted leading-relaxed">
                  <strong className="text-primary">
                    The AI Mentor is available 24/7!
                  </strong>
                  <br />
                  Get help with engineering questions, learning AI,
                  and your career direction.
                </p>

                <p className="mt-6">Try:</p>

                <ul className="mt-2 list-disc pl-5 text-left text-secondary">
                  {EXAMPLE_LINES.map((line) => (
                    <li key={line}>{line}</li>
                  ))}
                </ul>

                <h4 className="text-muted leading-relaxed mt-5 text-xl">
                  Learn & grow with the power of{" "}
                  <strong>AI + mentorship</strong>.
                </h4>
              </div>

              <div className="text-center lg:text-left">
                <Link href="/login">
                  <button className="bg-primary hover:bg-charcoal text-white font-bold py-2 px-5 rounded focus:outline-none focus:shadow-outline">
                    Log in to use the AI Mentor
                  </button>
                </Link>
              </div>
            </div>
          </div>

          <div className="w-full lg:w-1/2 px-3 mb-12 lg:mb-0 pb-10 md:p-2">
            <div className="flex items-center justify-center">
              <img
                className="lg:max-w-lg lg:scale-100"
                src="/images/components/team.svg"
                alt="Slavo - Mentorship Platform"
              />
            </div>
          </div>
        </div>
      )}
    </section>
  );
};
