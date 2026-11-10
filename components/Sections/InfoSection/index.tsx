import { InfoItem } from "./InfoItem/Index";
import { infos } from "@/lib/constants/programsPageInfo";

export const InfoSection = () => {
          return (
            <section className="pt-12">
            <div className="container py-12 mx-auto">
              <div className="flex flex-wrap">
                <div
                  className="w-full md:w-1/2 pr-12 px-3 mb-12 md:mb-0"
                >
                  <img
                    className="sm:max-w-sm lg:max-w-full mx-auto"
                    src="/images/components/service_min.png"
                    alt="Learn new Skills"
                  />
                </div>
                <div className="w-full md:w-1/2 px-3 order-1 md:order-1">
                  <div className="max-w-md-2">
                    <div className="mb-4">
                      <span
                        className="text-xs py-1 px-3 text-primary font-semibold bg-subtle rounded-xl"
                      >
                        Why choose us
                      </span>
                      <h2
                        className="text-4xl mt-3 font-bold font-heading"
                      >
                        We Provide the best <br />
                        <span className="text-primary">
                          environment
                        </span>{" "}
                        for personal growth.
                      </h2>
                    </div>
  
                    <p
                      className="mb-6 leading-loose text-muted"
                    >
                      You spend 86,400 hours of your life at work.
                      <br />
                      You deserve a job that you love!
                    </p>
                      <div className="flex flex-wrap">
                      {infos.map((info, index) => (
                        <InfoItem key={index} {...info} />
                      ))}
                    </div>

                </div>
							</div>
						</div>
					</div>
				</section>
            
          );
        };