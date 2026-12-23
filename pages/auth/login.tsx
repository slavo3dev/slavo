import type { GetServerSideProps } from "next";

/** Old link: sign-in now lives at /login (email, password or GitHub). */
export const getServerSideProps: GetServerSideProps = async () => ({ redirect: { destination: "/login", permanent: false } });

export default function AuthLogin() {
  return null;
}
