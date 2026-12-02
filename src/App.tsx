import { useEffect, useCallback, useState } from "react";
import {
  BrowserRouter,
  Routes,
  Route,
  Link,
  Outlet,
  Navigate,
  useLocation,
} from "react-router-dom";
import Home from "./sections/Home.tsx";
import GameNights from "./sections/GameNights.tsx";
import Players from "./sections/Players.tsx";
import PlayerProfile from "./sections/PlayerProfile.tsx";
import Cage from "./sections/Cage.tsx";
import Info from "./sections/Info.tsx";
import SignIn from "./sections/SignIn.tsx";
import { CLUB, members as seedMembers, tournaments as seedTournaments } from "./data.ts";
import { ClubContext, useClub, type ClubContextValue } from "./ClubContext.ts";
import { loadClubData, getCurrentUser } from "./api.ts";

// The five screens. `also` lists other paths that belong to the same screen so
// its button stays lit (a player's profile is part of Players).
const nav = [
  { to: "/", label: "Home", short: "Home", icon: "🏠" },
  { to: "/nights", label: "Game Nights", short: "Nights", icon: "🃏" },
  { to: "/players", label: "Players", short: "Players", icon: "👥", also: "/player/" },
  { to: "/stats", label: "The Cage", short: "The Cage", icon: "💰" },
  { to: "/rules", label: "Rules & Info", short: "Rules", icon: "📜" },
];

const isActive = (n: (typeof nav)[number], pathname: string): boolean =>
  n.to === "/"
    ? pathname === "/"
    : pathname.startsWith(n.to) || (!!n.also && pathname.startsWith(n.also));

function ScrollToTop() {
  const { pathname, hash } = useLocation();
  useEffect(() => {
    const target = hash ? document.getElementById(hash.slice(1)) : null;
    if (target) target.scrollIntoView({ block: "start" });
    else window.scrollTo(0, 0);
  }, [pathname, hash]);
  return null;
}

function Layout() {
  const { pathname } = useLocation();
  const { user, authChecked, source, loaded } = useClub();
  const firstName = (user?.name || user?.email || "").split(/[\s@]/)[0];
  const signInTo =
    pathname === "/" || pathname === "/signin"
      ? "/signin"
      : `/signin?from=${encodeURIComponent(pathname)}`;

  return (
    <div className="app">
      <ScrollToTop />
      <header className="topbar">
        <Link className="brand" to="/">
          <img className="brand-logo" src="/logo.png" alt="" width={40} height={40} />
          {CLUB.name}
        </Link>

        <nav className="topnav" aria-label="Main">
          {nav.map((n) => (
            <Link
              key={n.to}
              to={n.to}
              className={`nav-btn ${isActive(n, pathname) ? "active" : ""}`}
              aria-current={isActive(n, pathname) ? "page" : undefined}
            >
              {n.label}
            </Link>
          ))}
        </nav>

        {authChecked &&
          (user ? (
            <Link className="account-btn signed-in" to="/signin" title="Your account and sign out">
              <span aria-hidden="true">👤</span> {firstName || "Account"}
            </Link>
          ) : (
            <Link
              className="account-btn"
              to={signInTo}
              title="Only needed to record or change things"
            >
              Sign in
            </Link>
          ))}
      </header>

      {loaded && source === "seed" && (
        <p className="offline-banner" role="status">
          ⚠️ Can't reach the club records right now, so you're seeing sample data and changes
          won't save. Try again in a minute.
        </p>
      )}

      <main id="top">
        {pathname !== "/" && (
          <div className="page-brand">
            <img className="page-brand-logo" src="/logo.png" alt="Hocus Pokers" width={72} height={72} />
          </div>
        )}
        <Outlet />
      </main>

      <footer className="footer">
        <span className="brand-suit">♣</span>
        <p>
          {CLUB.name} · {CLUB.location} · Established {CLUB.foundedYear}
        </p>
        <p className="footer-fine">
          Members club stats tracker. Please gamble responsibly.
        </p>
      </footer>

      {/* Phones get the five screens as a fixed bar along the bottom. */}
      <nav className="tabbar" aria-label="Main">
        {nav.map((n) => (
          <Link
            key={n.to}
            to={n.to}
            className={`tab ${isActive(n, pathname) ? "active" : ""}`}
            aria-current={isActive(n, pathname) ? "page" : undefined}
          >
            <span className="tab-icon" aria-hidden="true">{n.icon}</span>
            <span className="tab-label">{n.short}</span>
          </Link>
        ))}
      </nav>
    </div>
  );
}

export default function App() {
  const [club, setClub] = useState<ClubContextValue>({
    members: seedMembers,
    tournaments: seedTournaments,
    source: "seed",
    loaded: false,
    user: null,
    authChecked: false,
    refresh: async () => {},
  });

  const refresh = useCallback(async () => {
    const data = await loadClubData();
    setClub((prev) => ({ ...prev, ...data, loaded: true, refresh }));
  }, []);

  useEffect(() => {
    let active = true;
    loadClubData().then((data) => {
      if (active) setClub((prev) => ({ ...prev, ...data, loaded: true, refresh }));
    });
    getCurrentUser().then((user) => {
      if (active) setClub((prev) => ({ ...prev, user, authChecked: true }));
    });
    return () => {
      active = false;
    };
  }, [refresh]);

  return (
    <ClubContext.Provider value={club}>
      <BrowserRouter>
        <Routes>
          <Route element={<Layout />}>
            <Route index element={<Home />} />
            <Route path="nights" element={<GameNights />} />
            <Route path="players" element={<Players />} />
            <Route path="player/:id" element={<PlayerProfile />} />
            <Route path="stats" element={<Cage />} />
            <Route path="rules" element={<Info />} />
            <Route path="signin" element={<SignIn />} />

            {/* Old addresses (WhatsApp links, notifications, bookmarks) still
                land on the right screen. */}
            <Route path="plan" element={<Navigate to="/nights#plan" replace />} />
            <Route path="tournaments" element={<Navigate to="/nights" replace />} />
            <Route path="leaderboard" element={<Navigate to="/players" replace />} />
            <Route path="members" element={<Navigate to="/players#members" replace />} />
            <Route path="halloffame" element={<Navigate to="/stats?tab=fame" replace />} />
            <Route path="cardroom" element={<Navigate to="/" replace />} />
            <Route path="admin" element={<Navigate to="/signin" replace />} />
            <Route path="*" element={<Navigate to="/" replace />} />
          </Route>
        </Routes>
      </BrowserRouter>
    </ClubContext.Provider>
  );
}
