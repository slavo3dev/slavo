"use client";

import { FC, useEffect, useState, useContext, useRef } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { FiUser } from "react-icons/fi";

import classes from "./navigation.module.css";
import { Logo } from "../Logo";
import { Burger } from "./mobileView";
import UserInfoContext from "context/UserInfoContext";
import { LoginModal } from "@/components/Auth/LoginPopup";
import { NavigationProps } from "@/Types/Navigation";
import { BlogDropDown } from "@/components/Posts/BlogDropDown";
import { NotificationsBell } from "@/components/NotificationsBell";
import supabase from "@/lib/supabase";

export const MainNavigation: FC<NavigationProps> = ({
  categories,
}) => {
  const [headStyle, setHeadStyle] = useState<boolean>(true);
  const { userInfo } = useContext(UserInfoContext);
  const [showLoginModal, setShowLoginModal] =
    useState<boolean>(false);
  const [showUserDropdown, setShowUserDropdown] = useState(false);
  const [isSubscribed, setIsSubscribed] = useState<boolean>(false);

  const userEmail = userInfo?.email;
  // next/navigation hooks work under both the Pages Router and the App Router.
  const router = useRouter();
  const pathname = usePathname() ?? "";

  const dropdownRef = useRef<HTMLDivElement | null>(null);

  const toggleLoginModal = () => setShowLoginModal((prev) => !prev);

  const handleCategorySearch = (category: string) => {
    router.push(
      category === "ALL" ? "/blog" : `/category/${category}`,
    );
  };

  useEffect(() => {
    const handleScroll = () => {
      setHeadStyle(window.scrollY <= 50);
    };

    window.addEventListener("scroll", handleScroll);

    return () => window.removeEventListener("scroll", handleScroll);
  }, []);

  useEffect(() => {
    if (userEmail) {
      setShowLoginModal(false);
    }
  }, [userEmail]);

  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      if (
        dropdownRef.current &&
        !dropdownRef.current.contains(event.target as Node)
      ) {
        setShowUserDropdown(false);
      }
    };

    document.addEventListener("mousedown", handleClickOutside);

    return () =>
      document.removeEventListener("mousedown", handleClickOutside);
  }, []);

  useEffect(() => {
    const fetchSubscriptionStatus = async () => {
      if (!userInfo) return;

      const { data, error } = await supabase
        .from("profile")
        .select("is_subscribed")
        .eq("id", userInfo.id)
        .single();

      if (error) {
        console.error("Error fetching subscription status:", error);
      } else {
        setIsSubscribed(data?.is_subscribed || false);
      }
    };

    fetchSubscriptionStatus();
  }, [userInfo]);

  const primaryLinks = [
    { href: "/learn", label: "Learn" },
    { href: "/programs", label: "Programs" },
    { href: "/porch", label: "Porch" },
  ];

  // "Learn" also covers the academy and track catalog.
  const sectionPrefixes: Record<string, string[]> = { "/learn": ["/learn", "/academies", "/tracks"] };
  const isActive = (href: string) =>
    (sectionPrefixes[href] ?? [href]).some(
      (prefix) => pathname === prefix || pathname.startsWith(`${prefix}/`),
    );

  const linkClass = (href: string) =>
    `relative py-2 text-[15px] font-medium transition-colors after:absolute after:inset-x-0 after:-bottom-[21px] after:h-0.5 after:rounded-full after:transition-colors ${
      isActive(href)
        ? "text-primary after:bg-accent"
        : "text-secondary hover:text-primary after:bg-transparent"
    }`;

  return (
    <header className={`${classes.header} ${headStyle ? "" : classes.scrolled}`}>
      <div className={classes.inner}>
        <Logo />

        <nav className={classes.navMenu} aria-label="Main">
          <ul className="m-0 flex list-none items-center gap-8 p-0">
            {primaryLinks.map((link) => (
              <li key={link.href}>
                <Link
                  href={link.href}
                  className={linkClass(link.href)}
                  aria-current={isActive(link.href) ? "page" : undefined}
                >
                  {link.label}
                </Link>
              </li>
            ))}
            <li
              className={`text-[15px] font-medium ${
                isActive("/blog") || isActive("/category")
                  ? "text-primary"
                  : "text-secondary hover:text-primary"
              }`}
            >
              <BlogDropDown
                categories={categories}
                onSearch={handleCategorySearch}
                selectedCategory=""
                setActiveCategory={() => {}}
              />
            </li>
          </ul>
        </nav>

        <div className={classes.actions}>
          {userEmail ? (
            <div className="flex items-center gap-2">
              <NotificationsBell />

              <div ref={dropdownRef} className="relative">
                <button
                  type="button"
                  onClick={() => setShowUserDropdown((prev) => !prev)}
                  className={`flex h-10 w-10 items-center justify-center rounded-full border transition-colors ${
                    isSubscribed
                      ? "border-accent bg-tint text-accent"
                      : "border-border bg-white text-primary hover:border-primary"
                  }`}
                  aria-label="Open user menu"
                  aria-expanded={showUserDropdown}
                >
                  <FiUser size={18} />
                </button>

                {showUserDropdown && (
                  <div className="absolute right-0 z-50 mt-3 w-60 rounded-lg border border-border bg-white p-2 text-left text-sm font-normal shadow-lg">
                    <p className="truncate px-3 py-2 text-xs text-muted">
                      {userEmail}
                    </p>
                    {[
                      { href: "/dashboard", label: "Dashboard" },
                      { href: "/mentor", label: "AI Mentor" },
                      { href: "/subscription", label: "Subscription" },
                      { href: "/free-resources", label: "Free resources" },
                    ].map((item) => (
                      <Link
                        key={item.href}
                        href={item.href}
                        onClick={() => setShowUserDropdown(false)}
                        className="block rounded-md px-3 py-2 text-primary hover:bg-subtle"
                      >
                        {item.label}
                      </Link>
                    ))}
                    <div className="my-1 border-t border-border" />
                    <Link
                      href="/auth/logout"
                      className="block rounded-md px-3 py-2 text-secondary hover:bg-subtle hover:text-primary"
                    >
                      Log out
                    </Link>
                  </div>
                )}
              </div>
            </div>
          ) : (
            <>
              <button
                type="button"
                onClick={toggleLoginModal}
                className="rounded-md px-3 py-2 text-[15px] font-medium text-secondary transition-colors hover:text-primary"
              >
                Log in
              </button>
              <Link
                href="/learn"
                className="group inline-flex items-center gap-1.5 rounded-full bg-primary px-5 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-accent focus:outline-none focus-visible:ring-2 focus-visible:ring-functional focus-visible:ring-offset-2"
              >
                Start free
                <span aria-hidden="true" className="transition-transform group-hover:translate-x-0.5">→</span>
              </Link>
            </>
          )}
        </div>

        <Burger userInfo={userInfo} categories={categories} />
      </div>

      {showLoginModal && (
        <>
          <div className="fixed inset-0 z-40 bg-black/50" />

          <div className="fixed left-1/2 top-1/2 z-50 w-full max-w-xl -translate-x-1/2 -translate-y-1/2 transform rounded-lg p-6">
            <LoginModal
              isOpen={showLoginModal}
              onClose={() => setShowLoginModal(false)}
            />
          </div>
        </>
      )}
    </header>
  );
};
