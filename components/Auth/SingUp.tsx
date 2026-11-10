/* eslint-disable indent */
import supabase from "lib/supabase";
import { useState, FC } from "react";

export const SignUp: FC = () => {
  const [newUserEmail, setNewUserEmail] = useState<string>("");
  const [newUserPassword, setNewUserPassword] = useState<string>("");
  const [signUpError, setSignUpError] = useState<string>("");
  const [emailConfirmationSent, setEmailConfirmationSent] =
    useState<boolean>(false);
  const [matchingPassword, setMatchingPassword] =
    useState<string>("");

  const signUpWithEmail = async () => {
    try {
      const signUpPromise = await supabase.auth.signUp({
        email: newUserEmail,
        password: newUserPassword,
      });
      const { error } = signUpPromise;
      if (error) {
        console.log("Error during signUp: ", error);
        setSignUpError(error.message);
      } else {
        console.log("Sign up successful");
        setEmailConfirmationSent(true);
      }
    } catch (error) {
      console.log("Error during signUp: ", error);
    }
  };

  return (
    <form className="space-y-4 md:space-y-6" action="#">
      {emailConfirmationSent ? (
        <div className="flex items-center justify-center flex-col mt-5">
          <div className="h-[200px] bg-primary w-full text-white flex items-center justify-center flex-col gap-5">
            <div className="flex flex-col gap-3">
              <div className="text-center text-sm sm:text-xl tracking-widest font-normal">
                THANKS FOR SIGNING UP!
              </div>
              <div className="text-xl sm:text-3xl text-center tracking-wider font-bold capitalize">
                Verify your E-mail Address
              </div>
            </div>
          </div>
        </div>
      ) : (
        <div>
          <div>
            <label
              htmlFor="email"
              className="block mb-2 text-sm font-medium text-secondary "
            >
              Your email
            </label>
            <input
              onChange={(e) => {
                setNewUserEmail(e.target.value);
              }}
              type="email"
              name="email"
              id="email"
              className="text-primary text-xs font-semibold border-2 border-white border-b-primary border-l-primary sm:text-sm rounded-bl-lg block w-full p-2.5"
              placeholder="name@company.com"
            />
          </div>
          <div>
            <label
              htmlFor="password"
              className="block mb-2 text-sm font-medium text-secondary "
            >
              Password
            </label>
            <input
              onChange={(e) => {
                setNewUserPassword(e.target.value);
              }}
              type="password"
              name="password"
              id="password"
              placeholder="••••••••"
              className="text-primary sm:text-sm border-2 border-white border-b-primary border-l-primary rounded-bl-lg block w-full p-2.5"
            />

            <div>
              <label
                htmlFor="password"
                className="block mb-2 text-sm font-medium text-secondary "
              >
                Confirm Password
              </label>
              <input
                onChange={(e) => {
                  setMatchingPassword(e.target.value);
                }}
                type="password"
                name="password"
                id="password"
                placeholder="••••••••"
                className="text-primary sm:text-sm border-2 border-white border-b-primary border-l-primary rounded-bl-lg block w-full p-2.5"
              />
            </div>
            {signUpError}
            <div className="flex items-center justify-between">
              <div className="flex items-start">
                <div className="flex items-center h-5"></div>
              </div>
            </div>
            <button
              onClick={(e) => {
                e.preventDefault();
                if (matchingPassword == newUserPassword) {
                  signUpWithEmail();
                } else {
                  setSignUpError("Passwords Not Matching");
                }
              }}
              type="submit"
              className="bg-white text-primary hover:bg-charcoal hover:text-white border-2 border-primary focus:ring-4 focus:ring-functional focus:outline-none rounded-md px-4 py-2 text-sm font-medium"
            >
              Sign up
            </button>
          </div>
        </div>
      )}
    </form>
  );
};
