/* eslint-disable @typescript-eslint/no-explicit-any */
import type { NextPage, GetStaticProps } from "next";
import { HeadBasePage, LearningSources } from "../components";
import { Source } from "@/Types/FreeReSources";
import supabase from "lib/supabase";
import { toPublicSource } from "lib/sources/public";


type FreeSourceProps = {
  sources: Source[];
};

const FreeSource: NextPage<FreeSourceProps> = ( { sources }: any ) => {


	return (
		<>
			<HeadBasePage
				title="Free Learning Resources for Career Change - Share & Discover Web Development"
				description="Discover free learning resources for a career change. Share and find web development tutorials, guides, and tools to boost your skills and advance your career."
			/>
			<LearningSources sources={sources} />
		</>
	);
};

export const getStaticProps: GetStaticProps = async () => {

	const { data: sources, error } = await supabase
		.from("sources")
		.select("*")
		.order("like", { ascending: false });

	if (error) {
		return {
			props: {
				sources: [],
				error: "There was a problem getting data",
			},
			revalidate: 60,
		};
	}

	// Submitter emails and the list of people who liked each entry stay on the
	// server: the page gets a like count only (signed-in viewers fetch their own
	// "liked" state from /api/sources/viewer).
	return {
		props: {
			sources: (sources ?? []).map((row) => toPublicSource(row)),
		},
		revalidate: 60,
	};
};

export default FreeSource;
