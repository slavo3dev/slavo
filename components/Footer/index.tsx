import { FC } from "react";
import React from "react";
import Image from "next/image";
import Link from "next/link";

export const Footer:FC = () => {
	return (
		<footer className="bg-[#0b2238] text-white">
			<div className="mx-auto grid max-w-7xl gap-10 px-6 py-10 md:grid-cols-[1fr_auto] lg:px-8">
				<div className="max-w-md">
					<Link href="/" className="text-2xl font-semibold text-white">Slavo.io</Link>
					<p className="mt-3 text-sm leading-6 text-[#d9e8f7]">
						Microlearning, deliberate practice, and projects that bring new skills to life.
					</p>
					<p className="mt-3 text-xs leading-5 text-[#b8cce0]">
						Part of{" "}
						<a href="https://www.prototypenext.com" target="_blank" rel="noreferrer" className="underline decoration-[#7894ae] underline-offset-4 hover:text-white">
							Prototype.NEXT
						</a>
						. LearningWar and AriClear remain separate products.
					</p>
				</div>
				<nav aria-label="Footer" className="md:min-w-64">
					<h2 className="text-xs font-bold uppercase tracking-[0.14em] text-[#b8d7f5]">Explore Slavo</h2>
					<ul className="mt-4 grid list-none grid-cols-2 gap-x-8 gap-y-3 text-sm text-[#d9e8f7]">
						<li><Link className="hover:text-white" href="/learn">Learning paths</Link></li>
						<li><Link className="hover:text-white" href="/free-resources">Free resources</Link></li>
						<li><Link className="hover:text-white" href="/porch">Porch community</Link></li>
						<li><Link className="hover:text-white" href="/about">About Slavo</Link></li>
					</ul>
				</nav>
			</div>
			<div className="border-t border-[#35516b]">
				<div className="mx-auto flex max-w-7xl flex-col-reverse items-center gap-5 px-6 py-5 sm:flex-row sm:justify-between lg:px-8">
					<p className="text-center text-xs text-[#b8cce0] sm:text-left">
						&copy; {new Date().getFullYear()} Slavo.io. All rights reserved.
					</p>
					<div className="flex items-center gap-5" aria-label="Social media">
						<a href="https://twitter.com/slavo3dev" target="_blank" rel="noreferrer" aria-label="Slavo on X" className="rounded-sm focus:outline-none focus-visible:ring-2 focus-visible:ring-[#b8d7f5]">
							<img src="/images/icons/twitter-blue.svg" alt="" className="h-6 w-6" />
						</a>
						<a href="https://www.instagram.com/slavo_3/" target="_blank" rel="noreferrer" aria-label="Slavo on Instagram" className="rounded-sm focus:outline-none focus-visible:ring-2 focus-visible:ring-[#b8d7f5]">
							<img src="/images/icons/instagram-blue.svg" alt="" className="h-6 w-6" />
						</a>
						<a href="https://www.linkedin.com/in/slavopopovic/" target="_blank" rel="noreferrer" aria-label="Slavo on LinkedIn" className="rounded-sm focus:outline-none focus-visible:ring-2 focus-visible:ring-[#b8d7f5]">
							<Image src="/images/icons/linkedin-circled-48.png" alt="" width={24} height={24} />
						</a>
					</div>
				</div>
			</div>
		</footer>
	);
};

