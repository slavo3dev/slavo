/* eslint-disable @typescript-eslint/no-explicit-any */
import { useState, useContext, FC } from "react";
import { CATEGORIES } from "lib/constants";
import axios from "axios";
import { isValidHttpUrl } from "lib/constants";
import { NewResourceFromProps } from "lib/types";
import UserInfoContext from "context/UserInfoContext";

export const NewResourceFrom: FC<NewResourceFromProps> = ( { setSources, setShowForm } ) => {
	const [text, setText] = useState("");
	const [source, setSource] = useState("");
	const [category, setCategory ] = useState( "" );
	const [ isUploading, setIsUploading ] = useState( false );

	const { userInfo } = useContext( UserInfoContext );
	const email = userInfo?.email || "";
	const textLength = text.length;
    
	async function handleSubmit(e: { preventDefault: () => void; }) {
		// 1. Prevent browser reload
		e.preventDefault();

		if (text && isValidHttpUrl(source) && category && textLength <= 200) {
			try {
				setIsUploading(true);
				const response = await axios.post("api/createSource", {
					text,
					source,
					category,
					email
				});
				const newSource = response.data.data; 
				setSources((sources: any) => [newSource, ...sources]); 

				setText("");
				setSource("");
				setCategory("");
				setIsUploading(false);
				setShowForm(false);
				
	
			} catch (error) {
				throw new Error("Something Went Wrong Message was not saved!!!");
			}

		}
	}

	const handleOnClose = () => { setShowForm(false); };
 

	return (
		<>
			<div className="fixed inset-0 bg-primary bg-opacity-75 transition-opacity"></div>
			<div className="flex fixed inset-0 z-10 overflow-y-auto items-center justify-center">
				{ isUploading && <h3 style={ { color: "red", textDecoration: "underline", backgroundColor: "white", padding: "1rem" } }>Thank You so much for sharing this with the Comunity</h3> }
				<div className="w-full max-w-lg bg-border p-9 shadow-lg shadow-black/5 transition-all rounded-lg sm:my-8 sm:w-full sm:max-w-lg">
					<div className="flex flex-wrap -mx-3 mb-6">
						<div className="w-full md:w-1/2 px-3 mb-6 md:mb-0">
							<label className="block uppercase tracking-wide text-secondary text-xs font-bold mb-2" htmlFor="grid-first-name">
                            Add URL Source
							</label>
							<input
								className="appearance-none block w-full bg-border text-secondary border border-danger rounded py-3 px-4 mb-3 leading-tight focus:outline-none focus:bg-white" id="grid-first-name"
								type="text"
								value={ source }
								placeholder='Question Title / Topic'
								onChange={ ( e ) => setSource( e.target.value ) }
								disabled={ isUploading }
							/>
							{(source.length === 0 ||  !isValidHttpUrl(source) ) ? <p className="text-danger text-xs italic">Please fill out this field or Add proper URL.</p> : "" }
						</div>
						<div className="w-full md:w-1/2 px-3">
							<label className="block uppercase tracking-wide text-secondary text-xs font-bold mb-2" htmlFor="select_category">
                            Category
							</label>
							<select
								className="block appearance-none w-full bg-border border border-border text-secondary py-3 px-4 pr-8 rounded leading-tight focus:outline-none focus:bg-white focus:border-muted"
								id="select_category"
								value={category}
								onChange={(e) => setCategory(e.target.value)}
								disabled={isUploading}
							>
								{ CATEGORIES.map( ( cat: any ) => (
									<option key={ cat.name } value={ cat.name }>
										{ cat.name }
									</option>
								) ) }
							</select>
						</div>
					</div>
					<div className="flex flex-wrap -mx-3 mb-6">
						<div className="w-full px-3">
							<label className="block uppercase tracking-wide text-secondary text-xs font-bold mb-2" htmlFor="question-topic">
                            Description About The Source
							</label>
							<textarea
								id="question-topic"
								rows={ 4 }
								className="block p-2.5 w-full text-sm bg-border border border-border text-secondary rounded-lg focus:ring-functional focus:border-primary"
								placeholder='Add Short Description About The Source...'
								value={ text }
								onChange={ ( e ) => setText( e.target.value ) }
								disabled={ isUploading } />
							<p className="text-secondary text-xs italic">You Have 250 words to describe your source - You are helping Comunity - </p>
						</div>
					</div>
					<div className="itmes-center content-center w-full">
						<button className="bg-muted hover:bg-charcoal text-white w-1/3 font-bold py-2 px-4 border border-danger rounded" disabled={ isUploading } onClick={handleSubmit}>
                        Submit
						</button>
						<button className="bg-danger/10 hover:bg-charcoal w-1/3 font-bold py-2 px-4 border border-danger rounded float-right" onClick={handleOnClose} >
                        Cancel
						</button>
					</div>
				</div>
			</div>
		</>
	);
};