import { useState, useRef, FC } from "react";
import supabase from "lib/supabase";
import { useRouter } from "next/navigation";
import { ErrorAlertMsg } from "@/components/Alerts";
import { absoluteReturnUrl, safeReturnPath } from "@/lib/auth/returnPath";
import { PasswordInput } from "@/components/ui/PasswordInput";

interface LoginProps {
    signIn: () => void
    resetPassword: () => void; 
    /** Same-site path to return to after signing in (validated). */
    returnTo?: string;
    /** Called after an email sign-in instead of navigating (e.g. a modal that stays on the page). */
    onSignedIn?: () => void;
}

export const LoginForm: FC<LoginProps>= ( { signIn, resetPassword, returnTo, onSignedIn } ) =>
{
	const router = useRouter();

	const userEmailRef = useRef<HTMLInputElement>(null); 
	const userPasswordRef = useRef<HTMLInputElement>(null);
	const [signInError, setSigninError] = useState<string>("");

	const signInWithEmail = async () => {
		try {
			const email = userEmailRef.current?.value || "";
			const password = userPasswordRef.current?.value || "";
			const { error } = await supabase.auth.signInWithPassword({
			  email,
			  password,
			});
			
			if (error) {
				setSigninError(error.message);
			} else if (onSignedIn) {
				onSignedIn();
			} else if (returnTo) {
				router.push(safeReturnPath(returnTo));
			} else {
				const redirectUrl = process.env.NEXT_PUBLIC_LOCAL_HOST_URL || '/'
                router.push(redirectUrl);
			}
		} catch (error) {
			console.log(error);
		}
	};

	const signInWithGitHub = async () => {
        try {
            // With a return path, come back to that same-site page. Supabase only
            // honours redirect URLs on its allow list; otherwise it uses the Site URL.
            const redirectUrl = returnTo
                ? absoluteReturnUrl(returnTo, window.location.origin)
                : process.env.NEXT_PUBLIC_LOCAL_HOST_URL;
            const { error } = await supabase.auth.signInWithOAuth({
                provider: 'github', 
                options: {
                    redirectTo: redirectUrl, 
                },
            });
            if (error) {
                setSigninError(error.message);
            }
        } catch (error) {
            console.log(error);
        }
    };
	
	return (
		<>
			{ signInError && <ErrorAlertMsg title={signInError} /> }			
							<div className="px-4 py-6 sm:px-8">
								<div className="flex items-center justify-between">
									<h1 className="text-xl font-bold text-primary font-pj">Sign in</h1>
									<p className="text-base font-normal text-primary font-pj">Don’t have an account? <a onClick={() => signIn()} title="" className="font-bold rounded hover:underline focus:outline-none focus:ring-1 focus:ring-functional focus:ring-offset-2">Join now</a></p>
								</div>
								<form action="#" method="POST" className="mt-12">
									<div className="space-y-4">
										<div>
											<label  className="text-base font-medium text-primary font-pj"> Email </label>
											<div className="mt-2.5">
												<input
													ref={userEmailRef}
													type="email" name="" id="" placeholder="Email address" className="block w-full px-4 py-4 text-primary placeholder-muted bg-white border border-muted rounded-xl focus:border-primary focus:ring-functional caret-primary" />
											</div>
										</div>

										<div>
											<div className="flex items-center justify-between">
												<label htmlFor="login-password" className="text-base font-medium text-primary font-pj"> Password </label>

												<a onClick={() => resetPassword()} className="text-base font-medium text-muted rounded font-pj hover:text-primary hover:underline focus:outline-none focus:ring-1 focus:ring-functional focus:ring-offset-2"> Forgot Password? </a>
											</div>
											<div className="mt-2.5">
												<PasswordInput
													ref={userPasswordRef}
													name="password" id="login-password" autoComplete="current-password" placeholder="Password (min. 8 character)" className="block w-full px-4 py-4 text-primary placeholder-muted bg-white border border-muted rounded-xl focus:border-primary focus:ring-functional caret-primary" />
											</div>
										</div>
  
										{/* <div className="relative flex items-center mt-4">
										<div className="flex items-center h-5">
											<input type="checkbox" name="terms" id="terms" className="w-5 h-5 text-primary border-border rounded focus:ring-functional" />
										</div>

										<div className="ml-3 text-base">
											<label className="font-normal text-primary font-pj"> Remember me </label>
										</div>
									</div> */}
									</div>

									<button
										onClick={(e) => {
											e.preventDefault();
											signInWithEmail();
										}}
										type="submit"
										className="flex items-center justify-center w-full px-8 py-4 mt-5 text-base font-bold text-white transition-all duration-200 bg-primary border border-transparent rounded-xl focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-functional font-pj hover:bg-charcoal"
									>
                            Sign in
									</button>
								</form>

								<svg className="w-auto h-4 mx-auto mt-8 text-border" viewBox="0 0 172 16" fill="none" stroke="currentColor" xmlns="http://www.w3.org/2000/svg">
									<line y1="-0.5" x2="18.0278" y2="-0.5" transform="matrix(-0.5547 0.83205 0.83205 0.5547 11 1)" />
									<line y1="-0.5" x2="18.0278" y2="-0.5" transform="matrix(-0.5547 0.83205 0.83205 0.5547 46 1)" />
									<line y1="-0.5" x2="18.0278" y2="-0.5" transform="matrix(-0.5547 0.83205 0.83205 0.5547 81 1)" />
									<line y1="-0.5" x2="18.0278" y2="-0.5" transform="matrix(-0.5547 0.83205 0.83205 0.5547 116 1)" />
									<line y1="-0.5" x2="18.0278" y2="-0.5" transform="matrix(-0.5547 0.83205 0.83205 0.5547 151 1)" />
									<line y1="-0.5" x2="18.0278" y2="-0.5" transform="matrix(-0.5547 0.83205 0.83205 0.5547 18 1)" />
									<line y1="-0.5" x2="18.0278" y2="-0.5" transform="matrix(-0.5547 0.83205 0.83205 0.5547 53 1)" />
									<line y1="-0.5" x2="18.0278" y2="-0.5" transform="matrix(-0.5547 0.83205 0.83205 0.5547 88 1)" />
									<line y1="-0.5" x2="18.0278" y2="-0.5" transform="matrix(-0.5547 0.83205 0.83205 0.5547 123 1)" />
									<line y1="-0.5" x2="18.0278" y2="-0.5" transform="matrix(-0.5547 0.83205 0.83205 0.5547 158 1)" />
									<line y1="-0.5" x2="18.0278" y2="-0.5" transform="matrix(-0.5547 0.83205 0.83205 0.5547 25 1)" />
									<line y1="-0.5" x2="18.0278" y2="-0.5" transform="matrix(-0.5547 0.83205 0.83205 0.5547 60 1)" />
									<line y1="-0.5" x2="18.0278" y2="-0.5" transform="matrix(-0.5547 0.83205 0.83205 0.5547 95 1)" />
									<line y1="-0.5" x2="18.0278" y2="-0.5" transform="matrix(-0.5547 0.83205 0.83205 0.5547 130 1)" />
									<line y1="-0.5" x2="18.0278" y2="-0.5" transform="matrix(-0.5547 0.83205 0.83205 0.5547 165 1)" />
									<line y1="-0.5" x2="18.0278" y2="-0.5" transform="matrix(-0.5547 0.83205 0.83205 0.5547 32 1)" />
									<line y1="-0.5" x2="18.0278" y2="-0.5" transform="matrix(-0.5547 0.83205 0.83205 0.5547 67 1)" />
									<line y1="-0.5" x2="18.0278" y2="-0.5" transform="matrix(-0.5547 0.83205 0.83205 0.5547 102 1)" />
									<line y1="-0.5" x2="18.0278" y2="-0.5" transform="matrix(-0.5547 0.83205 0.83205 0.5547 137 1)" />
									<line y1="-0.5" x2="18.0278" y2="-0.5" transform="matrix(-0.5547 0.83205 0.83205 0.5547 172 1)" />
									<line y1="-0.5" x2="18.0278" y2="-0.5" transform="matrix(-0.5547 0.83205 0.83205 0.5547 39 1)" />
									<line y1="-0.5" x2="18.0278" y2="-0.5" transform="matrix(-0.5547 0.83205 0.83205 0.5547 74 1)" />
									<line y1="-0.5" x2="18.0278" y2="-0.5" transform="matrix(-0.5547 0.83205 0.83205 0.5547 109 1)" />
									<line y1="-0.5" x2="18.0278" y2="-0.5" transform="matrix(-0.5547 0.83205 0.83205 0.5547 144 1)" />
								</svg>

								<a
									href="#"
									title=""
									className="
                            flex
                            items-center
                            justify-center
                            w-full
                            px-8
                            py-4
                            mt-8
                            text-base
                            font-bold
                            text-primary
                            transition-all
                            duration-200
                            bg-subtle
                            border border-transparent
                            rounded-xl
                            hover:bg-border
                            focus:bg-border focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-functional
                            font-pj"
									role="button"onClick={signInWithGitHub}>
											Login in with Github
								</a>
							</div>
		</>
	);
};