import { useContext, useState, useEffect } from "react";
import UserInfoContext from "@/context/UserInfoContext";
import { LoginModal } from "@/components/Auth/LoginPopup";
import { PenLine } from "lucide-react";
import { QuoteFetcher } from "@/components/Quotes";

interface PorchHeaderProps {
  showForm: boolean;
  setShowForm: React.Dispatch<React.SetStateAction<boolean>>;
}

export const PorchHeader: React.FC<PorchHeaderProps> = ({ showForm, setShowForm }) => {
  const { userInfo } = useContext(UserInfoContext);
  const [showLoginPopup, setShowLoginPopup] = useState(false);
  const isAuth = !!userInfo?.email;

  const handleButtonClick = () => {
    if (isAuth) {
      setShowForm((prev) => !prev);
    } else {
      setShowLoginPopup(true);
    }
  };

  useEffect(() => {
    if (isAuth) {
      setShowLoginPopup(false);
    }
  }, [isAuth]);

  return (
    <header className="overflow-hidden rounded-3xl bg-primary text-white shadow-lg">
      <div className="grid gap-10 p-8 sm:p-10 lg:grid-cols-[1.3fr_1fr] lg:items-end lg:p-12">
        <div>
          <p className="inline-flex items-center gap-2 text-xs font-bold uppercase tracking-[0.16em] text-glow">
            <span className="h-1.5 w-1.5 rounded-full bg-glow" aria-hidden="true" />
            The Porch
          </p>
          <h1 className="mt-4 font-serif text-4xl font-normal leading-[1.08] text-white sm:text-5xl">
            Learn in public.
            <br />
            Grow together.
          </h1>
          <p className="mt-4 max-w-lg text-base leading-7 text-border">
            Share one thing you learned today, however small. Every update keeps
            your streak alive and encourages someone else to keep going.
          </p>
          <button
            type="button"
            onClick={handleButtonClick}
            aria-expanded={showForm}
            className="group mt-7 inline-flex items-center gap-2 rounded-full bg-accent px-6 py-3 text-sm font-semibold text-white transition-colors hover:bg-white hover:text-primary focus:outline-none focus-visible:ring-2 focus-visible:ring-glow focus-visible:ring-offset-2 focus-visible:ring-offset-primary"
          >
            <PenLine className="h-4 w-4" aria-hidden="true" />
            {showForm ? "Close" : isAuth ? "Post today\u2019s progress" : "Log in to post"}
          </button>
        </div>

        <div className="border-t border-charcoal pt-6 lg:border-l lg:border-t-0 lg:pl-8 lg:pt-0">
          <QuoteFetcher variant="dark" />
        </div>
      </div>

      {/* Login Modal */}
      {showLoginPopup && (
        <>
          <div className="fixed inset-0 z-40 bg-black/50" />
          <div className="fixed z-50 top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-full max-w-xl p-6">
            <LoginModal isOpen={showLoginPopup} onClose={() => setShowLoginPopup(false)} />
          </div>
        </>
      )}
    </header>
  );
};

export default PorchHeader;
