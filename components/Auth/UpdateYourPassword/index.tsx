import { FC } from "react";

import supabase from "lib/supabase";
import { useState } from "react";
import { useRouter } from "next/router";

import React from "react";
import { PasswordInput } from "@/components/ui/PasswordInput";


export const UpdateYourPassword: FC = () =>
{

	const router = useRouter();
	const [newPassword, setNewPassword] = useState<string>();
	const [matchingPassword, setMatchingPassword] = useState<string>();
	const [passwordError, setPasswordError] = useState<string>();

	const updateUserPassword = async () => {
		try {
			setPasswordError(undefined);
			const { data: current } = await supabase.auth.getSession();
			if (!current.session) {
				// The reset link signs the learner in through /auth/callback; without that session there's nothing to update.
				setPasswordError("This reset link has expired or was already used. Request a new one from the sign-in page.");
				return;
			}
			const { data, error } = await supabase.auth.updateUser({
				password: newPassword,
			} );
			if (error) {
				setPasswordError(error.message);
				return;
			}
			if ( data?.user?.email ) {
				router.push("/");
			}
		} catch {
			setPasswordError("Your password wasn't changed. Please try again.");
		}
	};
    
	return (
		<section className="py-10 bg-subtle sm:py-16 lg:py-24">
			<div className="px-4 mx-auto max-w-7xl sm:px-6 lg:px-8">
				<div className="max-w-2xl mx-auto text-center">
					<h2 className="text-3xl font-bold leading-tight text-primary sm:text-4xl lg:text-5xl">Update Your Password</h2>
					<p className="max-w-xl mx-auto mt-4 text-base leading-relaxed text-secondary">Login to your account</p>
				</div>

				<div className="relative max-w-md mx-auto mt-8 md:mt-16">
					<div className="overflow-hidden bg-white rounded-md shadow-md">
						<div className="px-4 py-6 sm:px-8 sm:py-7">
							<form action="#" method="POST">
								<div className="space-y-5">
									<div>
										<label className="text-base font-medium text-primary"> Password </label>
										<div className="mt-2.5 relative text-muted focus-within:text-secondary">
											<div className="absolute inset-y-0 left-0 z-10 flex items-center pl-3 pointer-events-none">
												<svg className="w-5 h-5" xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" stroke="currentColor">
													<path
														stroke-linecap="round"
														stroke-linejoin="round"
														stroke-width="2"
														d="M12 11c0 3.517-1.009 6.799-2.753 9.571m-3.44-2.04l.054-.09A13.916 13.916 0 008 11a4 4 0 118 0c0 1.017-.07 2.019-.203 3m-2.118 6.844A21.88 21.88 0 0015.171 17m3.839 1.132c.645-2.266.99-4.659.99-7.132A8 8 0 008 4.07M3 15.364c.64-1.319 1-2.8 1-4.364 0-1.457.39-2.823 1.07-4"
													/>
												</svg>
											</div>

											<PasswordInput
												autoComplete="new-password"
												onChange={(e) => {
													setNewPassword(e.target.value);
												}}
												placeholder="Enter your password"
												className="block w-full py-4 pl-10 pr-4 text-primary placeholder-muted transition-all duration-200 bg-white border border-border rounded-md focus:outline-none focus:border-primary caret-primary"
											/>
										</div>
									</div>

									<div>
										<div className="flex items-center justify-between">
											<label  className="text-base font-medium text-primary"> Confirm Password </label>

											<a href="/login" className="text-sm font-medium text-functional transition-all duration-200 hover:text-functional focus:text-functional hover:underline"> Cancel </a>
										</div>
										<div className="mt-2.5 relative text-muted focus-within:text-secondary">
											<div className="absolute inset-y-0 left-0 z-10 flex items-center pl-3 pointer-events-none">
												<svg className="w-5 h-5" xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" stroke="currentColor">
													<path
														stroke-linecap="round"
														stroke-linejoin="round"
														stroke-width="2"
														d="M12 11c0 3.517-1.009 6.799-2.753 9.571m-3.44-2.04l.054-.09A13.916 13.916 0 008 11a4 4 0 118 0c0 1.017-.07 2.019-.203 3m-2.118 6.844A21.88 21.88 0 0015.171 17m3.839 1.132c.645-2.266.99-4.659.99-7.132A8 8 0 008 4.07M3 15.364c.64-1.319 1-2.8 1-4.364 0-1.457.39-2.823 1.07-4"
													/>
												</svg>
											</div>

											<PasswordInput
												autoComplete="new-password"
												onChange={(e) => {
													setMatchingPassword(e.target.value);
												}}
												placeholder="Re-enter Password to Confirm"
												className="block w-full py-4 pl-10 pr-4 text-primary placeholder-muted transition-all duration-200 bg-white border border-border rounded-md focus:outline-none focus:border-primary caret-primary"
											/>
										</div>
									</div>
									{passwordError}
									<div>
										<button type="submit" className="inline-flex items-center justify-center w-full px-4 py-4 text-base font-semibold text-white transition-all duration-200 bg-primary border border-transparent rounded-md focus:outline-none hover:bg-charcoal focus:bg-charcoal"
											onClick={(e) => {
												e.preventDefault();
												if (matchingPassword == newPassword) {
													updateUserPassword();
												} else {
													setPasswordError("Passwords Not Matching");
												}
											}}>
                                    Reset Password 
										</button>
									</div>

									<div className="text-center">
										<p className="text-base text-secondary">Don’t have an account? <a href="/login" title="" className="font-medium text-functional transition-all duration-200 hover:text-functional hover:underline">Create a free account</a></p>
									</div>
								</div>
							</form>
						</div>
					</div>
				</div>
			</div>
		</section>

	);
};