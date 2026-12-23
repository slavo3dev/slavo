import { ContactForm } from "@/components/ContactForm"

export const ContactSection = () => {
  return (
    <section className="flex flex-col bg-subtle justify-center items-center h-full  pb-20 mt-3">
					<div className="container px-3">
						<div className="max-w-2xl mx-auto text-center">
							<div className="max-w-md mb-8 mx-auto">
								<span
									className="text-xs py-1 px-3 text-primary font-semibold bg-subtle rounded-xl"
								>
                  Contact Us
								</span>
								<h2
									className="mt-2 text-4xl font-bold font-heading"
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
  )
}
