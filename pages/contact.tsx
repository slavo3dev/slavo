import type { NextPage } from "next";
import { ContactForm, HeadBasePage } from "../components";


const Contact: NextPage = () => {


	return (
		<div className="">
			<HeadBasePage title={"Contact Us for Expert Career Change Guidance - Slavo.io Mentorship"} description="Discover how a career change into web development can open up new opportunities. Learn web development skills, programming languages, and tools to start your journey today." />
      <section className="flex flex-col min-h-screen py-20 items-center px-4">
				<div className="container">
					<div className="max-w-2xl mx-auto text-center">
						<div className="max-w-md mb-8 mx-auto">
							<span
								className="inline-block py-1 px-3 text-xs font-semibold bg-subtle text-primary rounded-xl"
							>
                Contact Us
							</span>
							<h2
                className="mt-2 text-3xl md:text-4xl lg:text-5xl xl:text-6xl font-bold font-heading"  							
							>
                We will{" "}
								<span className="text-primary">be glad</span> to
                hear from you!
							</h2>
						</div>
						<ContactForm />
					</div>
				</div>
			</section>
		</div>
	);
};

export default Contact;