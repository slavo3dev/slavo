import type { NextPage } from "next";
import { useRouter } from "next/router";
import { useContext, useEffect, useState } from "react";
import UserInfoContext from "@/context/UserInfoContext";
import { safeReturnPath } from "@/lib/auth/returnPath";
import {
  HeadBasePage,
  LoginForm,
  ResetPassword,
  CreateAccount,
} from "@components";

const Test: NextPage = () => {
  const [isAccountCreated, setIsAccountCreated] =
    useState<boolean>(true);
  const [isResetPassword, setIsResetPassword] =
    useState<boolean>(false);
  const router = useRouter();
  const { userInfo } = useContext(UserInfoContext);
  const isAuth = userInfo?.email;
  // `?next=` is validated: only same-site paths, otherwise the homepage.
  const nextPath = safeReturnPath(router.query.next);
  const returnTo = nextPath === "/" ? undefined : nextPath;
  // Set by /auth/callback and /auth/confirm when a sign-in or email link can't be used.
  const linkFailed = router.query.error === "link";

  useEffect(() => {
    if (isAuth) router.replace(nextPath);
  }, [isAuth, nextPath, router]);

  const toggleState = (
    setStateFunction: (arg0: (prevState: boolean) => boolean) => void,
  ) => {
    setStateFunction((prevState: boolean) => !prevState);
  };

  return (
    <>
      <HeadBasePage
        title="Login | Slavo"
        description="Login to your Slavo account to access mentorship and coding resources."
        noIndex
      />
      {linkFailed && (
        <p role="alert" className="mx-auto mt-6 max-w-md rounded-md border border-danger bg-white px-4 py-3 text-sm text-danger">
          That sign-in link has expired or was already used. Sign in, or request a new link.
        </p>
      )}
      {!isResetPassword ? (
        isAccountCreated ? (
          <LoginForm
            signIn={() => toggleState(setIsAccountCreated)}
            resetPassword={() => toggleState(setIsResetPassword)}
            returnTo={returnTo}
          />
        ) : (
          <CreateAccount
            signIn={() => toggleState(setIsAccountCreated)}
            returnTo={returnTo}
          />
        )
      ) : (
        <ResetPassword
          resetPassword={() => toggleState(setIsResetPassword)}
          onClose={() => toggleState(setIsResetPassword)} // added this line to fix the error with modal since onClose is not defined in ResetPassword. (we are not using this page for now)
        />
      )}
    </>
  );
};

export default Test;
