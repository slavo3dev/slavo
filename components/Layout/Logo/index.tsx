import { FC } from "react";
import Link from "next/link";
import classes from "./logo.module.css";

export const Logo: FC = () => (
  <Link href="/" className={classes.logo} aria-label="Slavo.io home">
    Slavo<span className={classes.dot}>.</span>io
  </Link>
);
