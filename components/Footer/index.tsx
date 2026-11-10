import { FC } from "react";
import React from "react";
import { FiInstagram, FiLinkedin, FiTwitter } from "react-icons/fi";
import Link from "next/link";
import { Subscribe } from "@/components/Subscribe";

export const Footer:FC = () => {
	return (
		<footer className="border-t border-charcoal bg-primary px-6 text-white lg:px-8">
			<div className="mx-auto grid max-w-7xl gap-12 py-16 md:grid-cols-[1.6fr_1fr_1fr]">
				<div className="max-w-md">
					<Link href="/" className="text-2xl font-bold tracking-tight text-white">
						Slavo<span className="text-glow">.</span>io
					</Link>
					<p className="mt-4 flex items-center gap-2 text-xs font-bold uppercase tracking-[0.16em] text-glow">
						<span className="h-1.5 w-1.5 rounded-full bg-glow" aria-hidden="true" />
						Never Stop Learning
					</p>
					<p className="mt-2 text-sm leading-6 text-border">
						Education for the future of work. Master technology, build your future, and live on your own terms.
					</p>
					<div className="mt-6">
						<p className="text-sm font-semibold text-white">Get one practical idea a week.</p>
						<div className="mt-3">
							<Subscribe buttonClassName="rounded-full bg-accent px-5 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-white hover:text-primary focus:outline-none focus-visible:ring-2 focus-visible:ring-glow focus-visible:ring-offset-2 focus-visible:ring-offset-primary" />
						</div>
					</div>
					<p className="mt-6 text-xs leading-5 text-muted">
						Part of{" "}
						<a href="https://www.prototypenext.com" target="_blank" rel="noreferrer" className="underline decoration-muted underline-offset-4 hover:text-white">
							Prototype.NEXT
						</a>
						.
					</p>
				</div>
				<nav aria-label="Footer: learn">
					<h2 className="flex items-center gap-2 text-xs font-bold uppercase tracking-[0.14em] text-white">
						<span className="h-1.5 w-1.5 rounded-full bg-glow" aria-hidden="true" />
						Learn
					</h2>
					<ul className="m-0 mt-5 grid list-none gap-3 p-0 text-sm text-border">
						<li><Link className="transition-colors hover:text-glow" href="/academies">Academies</Link></li>
						<li><Link className="transition-colors hover:text-glow" href="/learn">Learning paths</Link></li>
						<li><Link className="transition-colors hover:text-glow" href="/programs">Programs &amp; mentorship</Link></li>
						<li><Link className="transition-colors hover:text-glow" href="/free-resources">Free resources</Link></li>
						<li><Link className="transition-colors hover:text-glow" href="/blog">Blog</Link></li>
					</ul>
				</nav>
				<nav aria-label="Footer: community">
					<h2 className="flex items-center gap-2 text-xs font-bold uppercase tracking-[0.14em] text-white">
						<span className="h-1.5 w-1.5 rounded-full bg-glow" aria-hidden="true" />
						Community
					</h2>
					<ul className="m-0 mt-5 grid list-none gap-3 p-0 text-sm text-border">
						<li><Link className="transition-colors hover:text-glow" href="/porch">Porch</Link></li>
						<li><Link className="transition-colors hover:text-glow" href="/about">About Slavo</Link></li>
						<li><Link className="transition-colors hover:text-glow" href="/contact">Contact</Link></li>
					</ul>
				</nav>
			</div>
			<div className="mx-auto max-w-7xl border-t border-charcoal">
				<div className="flex flex-col-reverse items-center gap-5 py-6 sm:flex-row sm:justify-between">
					<p className="text-center text-xs text-border sm:text-left">
						&copy; {new Date().getFullYear()} Slavo.io. All rights reserved.
					</p>
					<div className="flex items-center gap-5" aria-label="Social media">
						<a href="https://twitter.com/slavo3dev" target="_blank" rel="noreferrer" aria-label="Slavo on X" className="flex h-10 w-10 items-center justify-center rounded-full border border-charcoal text-border transition-colors hover:border-glow hover:text-glow focus:outline-none focus-visible:ring-2 focus-visible:ring-glow">
							<FiTwitter className="h-5 w-5" aria-hidden="true" />
						</a>
						<a href="https://www.instagram.com/slavo_3/" target="_blank" rel="noreferrer" aria-label="Slavo on Instagram" className="flex h-10 w-10 items-center justify-center rounded-full border border-charcoal text-border transition-colors hover:border-glow hover:text-glow focus:outline-none focus-visible:ring-2 focus-visible:ring-glow">
							<FiInstagram className="h-5 w-5" aria-hidden="true" />
						</a>
						<a href="https://www.linkedin.com/in/slavopopovic/" target="_blank" rel="noreferrer" aria-label="Slavo on LinkedIn" className="flex h-10 w-10 items-center justify-center rounded-full border border-charcoal text-border transition-colors hover:border-glow hover:text-glow focus:outline-none focus-visible:ring-2 focus-visible:ring-glow">
							<FiLinkedin className="h-5 w-5" aria-hidden="true" />
						</a>
					</div>
				</div>
			</div>
		</footer>
	);
};

