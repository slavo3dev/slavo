import { FC } from "react";
import supabase from "lib/supabase";
import { authCallbackUrl } from "@/lib/auth/returnPath";
import { useState } from "react";
import { useRouter } from "next/router";

interface ResetPasswordProps
{
  resetPassword: () => void;
  onClose: () => void; 
}

export const ResetPassword: FC<ResetPasswordProps> = ( { resetPassword, onClose } ) =>
{
	const [email, setEmail] = useState("");
	const [errorMsg, setErrorMsg ] = useState("");
	const router = useRouter();
	const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
	const isEmailValid = email && emailRegex.test(email);
	
	const handlePasswordReset = async () => {

		setErrorMsg(""); // Clear previous error message

		if (!email) {
			setErrorMsg("Email is required.");
			return;
		}

		if (!emailRegex.test(email)) {
			setErrorMsg("Please enter a valid email address.");
			return;
		}

		try {
			const {error} = await supabase.auth.resetPasswordForEmail( email, {
				// The email link returns through /auth/callback, which opens the new-password form signed in.
				redirectTo: authCallbackUrl(window.location.origin, undefined, "recovery"),
			});
			//handlePasswordReset();

			if (error) {
				throw error;
			}

			setErrorMsg("Password reset email sent successfully. Please check your inbox.");	

			onClose();

			router.push(`/password-reset-success?email=${encodeURIComponent(email)}`);
		} catch (error: any) {
			console.log(`<ResetPassword Request>Error Msg: ${error.message}`);
			setErrorMsg(error.message);
		}
	};
    
	return (
			
		<div className="mx-auto max-w-7xl sm:px-6 lg:px-8">
		<div className="max-w-2xl mx-auto text-center">
			<h2 className="text-3xl font-bold leading-tight text-primary sm:text-4xl lg:text-5xl">Reset Your Password</h2>
			<p className="max-w-xl mx-auto mt-4 text-base leading-relaxed text-secondary">Login to your account</p>
		</div>
			<div className="px-4 py-6 sm:px-8 sm:py-7">
				<form action="#" method="POST">
					<div className="space-y-5">
						<div>
							<label className="text-base font-medium text-primary"> email </label>
							<div className="mt-2.5 relative text-muted focus-within:text-secondary">
								<div className="absolute inset-y-0 left-0 flex items-center pl-3 pointer-events-none">
									<svg className="w-5 h-5" xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" stroke="currentColor">
										<path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M16 12a4 4 0 10-8 0 4 4 0 008 0zm0 0v1.5a2.5 2.5 0 005 0V12a9 9 0 10-9 9m4.5-1.206a8.959 8.959 0 01-4.5 1.207" />
									</svg>
								</div>

								<input
									placeholder="Enter your email" 
									value={email} 
									onChange={(e) => setEmail(e.target.value)}
									className="block w-full py-4 pl-10 pr-4 text-primary placeholder-muted transition-all duration-200 bg-white border border-border rounded-md focus:outline-none focus:border-primary caret-primary"
								/>
							</div>
						</div>

						<div>
							<div className="flex items-center justify-between">
								<label  className="text-base font-medium text-primary"> </label>
								<a onClick={() => resetPassword()} className="text-sm font-medium text-functional transition-all duration-200 hover:text-functional focus:text-functional hover:underline"> Cancel </a>
							</div>
						</div>
						{ errorMsg }
						<div>
							<button type="button" disabled={!isEmailValid} 	className={`inline-flex items-center justify-center w-full px-4 py-4 text-base font-semibold text-white transition-all duration-200 border border-transparent rounded-md focus:outline-none ${
		                                                            isEmailValid ? "bg-primary hover:bg-charcoal focus:bg-charcoal" : "bg-muted cursor-not-allowed"
	}`}
								onClick={ async () => { await handlePasswordReset(); } }>
		                                                            Reset Password
							</button>
						</div>

						{/* <div className="text-center">
							<p className="text-base text-secondary">Don’t have an account? <a href="#" title="" className="font-medium text-functional transition-all duration-200 hover:text-functional hover:underline">Create a free account</a></p>
						</div> */}
					</div>
				</form>
			</div>
		</div>
	
	);
};