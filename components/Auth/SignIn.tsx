import { useState, FC } from "react";
import supabase from "lib/supabase";
import router from "next/router";

export const SignIn: FC = () => {
	const [userEmail, setUserEmail] = useState<string>(""); // add this to sign in
	const [userPassword, setUserPassword] = useState<string>("");
	const [signInError, setSigninError] = useState<string>("");
	const signInWithEmail = async () => {
		try {
			const signInPromise = await supabase.auth.signInWithPassword({
				email: userEmail,
				password: userPassword,
			});
			const { error } = signInPromise;
			if (error) {
				setSigninError(error.message);
			} else {
				router.push("/");
			}
		} catch (error) {
			console.log(error);
		}
	};

	return (
		<form className="space-y-4 md:space-y-6" action="#">
			<div>
				<label
					htmlFor="email"
					className="block mb-2 text-sm font-medium text-secondary "
				>
          Your email
				</label>
				<input
					onChange={(e) => {
						setUserEmail(e.target.value);
					}}
					type="email"
					name="email"
					id="email"
					className="text-primary text-xs font-semibold sm:text-sm border-2 border-white border-b-primary border-l-primary rounded-bl-lg block w-full p-2.5"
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
						setUserPassword(e.target.value);
					}}
					type="password"
					name="password"
					id="password"
					placeholder="••••••••"
					className="text-primary sm:text-sm border-2 border-white border-b-primary border-l-primary rounded-bl-lg block w-full p-2.5"
				/>
				{signInError}
			</div>

			<button
				onClick={(e) => {
					e.preventDefault();
					signInWithEmail();
				}}
				type="submit"
				className="bg-white text-primary hover:bg-charcoal hover:text-white focus:ring-4 border-2 border-primary focus:ring-functional focus:outline-none rounded-md px-4 py-2 text-sm font-medium"
			>
        Sign in
			</button>
		</form>
	);
};
