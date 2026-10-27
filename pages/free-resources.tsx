/* eslint-disable @typescript-eslint/no-explicit-any */
import type { NextPage, GetStaticProps } from "next";
import { HeadBasePage, LearningSources } from "../components";
import { Source } from "@/Types/FreeReSources";
import { supabasePublic } from "lib/supabase/public";
import { SOURCE_PUBLIC_COLUMNS, toPublicSource } from "lib/sources/public";
import { failPublicRead } from "lib/supabase/publicRead";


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

	const { data: sources, error } = await supabasePublic
		.from("sources")
		.select(SOURCE_PUBLIC_COLUMNS)
		.order("like", { ascending: false });

	// Never publish an empty resources page because a read failed (see lib/supabase/publicRead).
	if (error) failPublicRead("Free resources", error);

	// Display columns and the like count only: submitters and likers stay in the
	// database (signed-in viewers fetch their own "liked" state from /api/sources/viewer).
	return {
		props: {
			sources: (sources ?? []).map((row) => toPublicSource(row)),
		},
		revalidate: 60,
	};
};

export default FreeSource;
