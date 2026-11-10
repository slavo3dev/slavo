import { useState, useEffect } from "react";

type QuoteFetcherProps = { variant?: "light" | "dark" };

export const QuoteFetcher = ({ variant = "light" }: QuoteFetcherProps) => {
  const [currentQuote, setCurrentQuote] = useState<string | null>(null); 
  const [author, setAuthor] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState<boolean>(true);  

  const getQuote = async () => {
    try {
      const response = await fetch("/api/get-quotes");

      if (!response.ok) {
        throw new Error("Failed to fetch quote");
      }

      const data = await response.json();

      if (data && data.quote && data.author) {
        setCurrentQuote(data.quote);
        setAuthor(data.author);
        setError(null);
      } else {
        setError("No quote found");
      }
    } catch (error) {
      setError(`Error fetching quote: ${(error as Error).message}`);
      console.error("Error fetching quote:", error);
    } finally {
      setLoading(false);  
    }
  };

  useEffect(() => {
    getQuote();

    const interval = setInterval(() => {
      getQuote(); 
    }, 900000); 

    return () => clearInterval(interval);
  }, []); 

  return (
    <div className={variant === "dark" ? "w-full" : "mb-6 flex w-full flex-col justify-center"}>
      {loading ? (
        <p className={variant === "dark" ? "text-sm text-border" : "text-center"}>Loading...</p>
      ) : error ? (
        variant === "dark" ? null : <p className="text-center text-danger">{error}</p>
      ) : variant === "dark" ? (
        <figure>
          <blockquote className="font-serif text-xl leading-snug text-white">{`“${currentQuote}”`}</blockquote>
          <figcaption className="mt-3 text-sm text-glow">{author}</figcaption>
        </figure>
      ) : (
        <div className="text-center">
          <p className="text-lg font-extralight italic">{`"${currentQuote}"`}</p>
          <p className="text-sm">- {author}</p>
        </div>
      )}
    </div>
  );
};
