import { Link, useSearchParams } from "react-router-dom";
import { useClub } from "../ClubContext.ts";
import { loginUrl, logoutUrl, clubLogoutUrl } from "../api.ts";
import ClubPasswordLogin from "../components/ClubPasswordLogin.tsx";

function providerLabel(provider: string): string {
  switch (provider) {
    case "google":
      return "Google";
    case "aad":
    case "azureactivedirectory":
    case "microsoftaccount":
      return "Microsoft";
    case "dev":
      return "dev mode";
    case "club-password":
      return "club password";
    default:
      return provider;
  }
}

// Only allow returning to a path inside the app after sign-in.
const safePath = (p: string | null): string => (p && /^\/(?!\/)/.test(p) ? p : "/");

export default function SignIn() {
  const { user, authChecked } = useClub();
  const [params] = useSearchParams();
  const from = safePath(params.get("from"));

  return (
    <section className="section felt" id="signin">
      <div className="section-inner">
        <h2 className="section-title">{user ? "Your account" : "Sign in"}</h2>
        <p className="section-sub">
          {user
            ? user.canWrite === false
              ? "You're signed in."
              : "You're signed in, so you can start games, record results and edit the club records."
            : "You only need to sign in to record or change things. Everything can be viewed without it."}
        </p>

        <div className="admin-auth">
          {!authChecked ? (
            <p className="admin-auth-hint">Checking sign-in…</p>
          ) : user ? (
            <>
              <div className="admin-user">
                <span className="admin-user-info">
                  Signed in as <strong>{user.name || user.email}</strong>
                  <span className="admin-provider">via {providerLabel(user.provider)}</span>
                </span>
                <a
                  className="admin-signout"
                  href={user.provider === "club-password" ? clubLogoutUrl() : logoutUrl()}
                >
                  Sign out
                </a>
              </div>
              {user.canWrite === false && (
                <p className="admin-auth-hint signin-note">
                  This account can look around and join the banter, but it isn't set up to make
                  changes. Sign in with the club password instead, or ask the organiser.
                </p>
              )}
              <ul className="signin-links">
                <li>
                  <Link to="/nights">Game Nights</Link> — start a game, record buy-ins and results,
                  fix a past result.
                </li>
                <li>
                  <Link to="/players">Players</Link> — add or edit members, photos and trophies.
                </li>
              </ul>
            </>
          ) : (
            <div className="admin-login">
              <ClubPasswordLogin redirectTo={from} />
              <p className="admin-auth-hint signin-or">Or sign in with:</p>
              <div className="admin-login-buttons">
                <a className="login-btn google" href={loginUrl("google", from)}>
                  <span className="login-icon">G</span> Sign in with Google
                </a>
                <a className="login-btn microsoft" href={loginUrl("aad", from)}>
                  <span className="login-icon">⊞</span> Sign in with Microsoft
                </a>
              </div>
            </div>
          )}
        </div>
      </div>
    </section>
  );
}
