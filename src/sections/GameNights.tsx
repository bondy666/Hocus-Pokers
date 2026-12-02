import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Link, useLocation } from "react-router-dom";
import { useClub } from "../ClubContext.ts";
import type { Tournament } from "../data.ts";
import { getPlanning, type PlanningDate } from "../api.ts";
import InstallPrompt from "../components/InstallPrompt.tsx";
import Planner, { iso, prettyDate } from "./PlanNight.tsx";
import { GameCard, PendingNight, buildVenueBook, nightIsOver } from "./Tournaments.tsx";

// How many past nights to show before the "show earlier nights" button.
const RECENT_NIGHTS = 3;

const idNum = (id: string) => {
  const m = id.match(/\d+/g);
  return m ? Number(m.join("")) : 0;
};

// Everything about game nights on one page, in time order: tonight's game,
// the nights coming up, the date picker for future nights, then past nights.
export default function GameNights() {
  const { members, tournaments, user, authChecked, refresh } = useClub();
  const canWrite = !!user && user.canWrite !== false;
  const { hash } = useLocation();

  // Proposed dates and locked-in nights from the planner.
  const [dates, setDates] = useState<PlanningDate[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const load = useCallback(async () => {
    try {
      setDates(await getPlanning());
      setLoadError(null);
    } catch {
      setLoadError("Couldn't load the planned dates. Check your connection and try again.");
    } finally {
      setLoading(false);
    }
  }, []);
  useEffect(() => {
    void load();
  }, [load]);

  const refreshAll = useCallback(async () => {
    await refresh();
    await load();
  }, [refresh, load]);

  const [showAllPast, setShowAllPast] = useState(false);

  const todayIso = useMemo(() => iso(new Date()), []);
  const venueBook = useMemo(() => buildVenueBook(tournaments), [tournaments]);

  // The first game of each night (lowest id on that date) is the trophy game;
  // the latest (highest id) is the one that can start the next game.
  const { firstIds, latestIds } = useMemo(() => {
    const first = new Map<string, { id: string; n: number }>();
    const latest = new Map<string, { id: string; n: number }>();
    for (const t of tournaments) {
      const n = idNum(t.id);
      const f = first.get(t.date);
      if (!f || n < f.n) first.set(t.date, { id: t.id, n });
      const l = latest.get(t.date);
      if (!l || n > l.n) latest.set(t.date, { id: t.id, n });
    }
    return {
      firstIds: new Set([...first.values()].map((v) => v.id)),
      latestIds: new Set([...latest.values()].map((v) => v.id)),
    };
  }, [tournaments]);

  // Tonight: today's games plus anything still live from a night that isn't
  // over yet (it runs until 5am). Newest game first.
  const tonight = tournaments
    .filter((t) => t.date === todayIso || (t.status === "live" && !nightIsOver(t.date)))
    .sort((a, b) => idNum(b.id) - idNum(a.id));
  const tonightIds = new Set(tonight.map((t) => t.id));

  const locked = dates
    .filter((d) => d.locked)
    .sort((a, b) => (a.date < b.date ? -1 : 1));
  const lockedTonight = locked.filter((d) => d.date === todayIso);
  const lockedLater = locked.filter((d) => d.date !== todayIso);

  const upcomingGames = tournaments
    .filter((t) => !tonightIds.has(t.id) && t.status !== "complete" && t.date > todayIso)
    .sort((a, b) => (a.date < b.date ? -1 : 1));
  const upcomingIds = new Set(upcomingGames.map((t) => t.id));

  // Past nights, newest first, with that night's games in the order played.
  const byDate = new Map<string, Tournament[]>();
  for (const t of tournaments) {
    if (tonightIds.has(t.id) || upcomingIds.has(t.id)) continue;
    byDate.set(t.date, [...(byDate.get(t.date) ?? []), t]);
  }
  const pastNights = [...byDate.entries()]
    .sort((a, b) => (a[0] < b[0] ? 1 : -1))
    .map(([date, games]) => ({
      date,
      games: games.sort((a, b) => idNum(a.id) - idNum(b.id)),
    }));

  // Always show the most recent nights plus any night with an unfinished
  // (reopened) game, so nothing that needs attention is hidden.
  const visiblePast = showAllPast
    ? pastNights
    : pastNights.filter(
        (n, i) => i < RECENT_NIGHTS || n.games.some((g) => g.status !== "complete")
      );
  const hiddenCount = pastNights.length - visiblePast.length;

  // Old links (/plan) land on the date picker. The sections above it grow as
  // data arrives, so keep it in view for the first moments after landing.
  const landedAt = useRef(Date.now());
  useEffect(() => {
    if (!hash || Date.now() - landedAt.current > 4000) return;
    document.getElementById(hash.slice(1))?.scrollIntoView({ block: "start" });
  }, [hash, tournaments, dates, loading]);

  const card = (t: Tournament) => (
    <GameCard
      key={t.id}
      tournament={t}
      members={members}
      canWrite={canWrite}
      refresh={refreshAll}
      venueBook={venueBook}
      todayIso={todayIso}
      isFirstOfNight={firstIds.has(t.id)}
      isLatestOfNight={latestIds.has(t.id)}
    />
  );

  const pending = (night: PlanningDate) => (
    <PendingNight
      key={`plan-${night.id}`}
      night={night}
      members={members}
      isToday={night.date === todayIso}
      canWrite={canWrite}
      onStart={refreshAll}
      onRosterChange={load}
    />
  );

  const hasTonight = tonight.length > 0 || lockedTonight.length > 0;
  const hasUpcoming = lockedLater.length > 0 || upcomingGames.length > 0;

  return (
    <>
    <section className="section felt" id="nights">
      <div className="section-inner">
        <h2 className="section-title">Game Nights</h2>
        <p className="section-sub">
          Plan the next night, run tonight's game and look back at the ones before.
        </p>

        {authChecked && !user && (
          <p className="admin-banner">
            Anyone can suggest dates and mark who's in.{" "}
            <Link className="hint-link" to="/signin">Sign in</Link> to start games and record
            results.
          </p>
        )}

        {hasTonight && (
          <div className="gn-block" id="tonight">
            <h3 className="gn-heading">Tonight</h3>
            {canWrite && tonight.some((t) => t.status === "live") && (
              <p className="step-hint">
                Tap a player's name to record their buy-ins, finishing place and winnings. Buy-ins
                save as you tap. Press <strong>Finish game</strong> when the last hand is played.
              </p>
            )}
            <ul className="tournament-list">
              {lockedTonight.map(pending)}
              {tonight.map(card)}
            </ul>
          </div>
        )}

        <div className="gn-block" id="upcoming">
          <h3 className="gn-heading">Coming up</h3>
          {hasUpcoming ? (
            <ul className="tournament-list">
              {lockedLater.map(pending)}
              {upcomingGames.map(card)}
            </ul>
          ) : (
            <p className="gn-empty">
              {loading
                ? "Checking for planned nights…"
                : hasTonight
                  ? "No further nights booked yet — pick a date below."
                  : "No night booked yet — pick a date below to get one in the diary."}
            </p>
          )}
        </div>

        <div className="gn-block" id="plan">
          <h3 className="gn-heading">Pick a date</h3>
          <Planner dates={dates} loading={loading} loadError={loadError} load={load} />
        </div>

        <div className="gn-block" id="past">
          <h3 className="gn-heading">Past nights</h3>
          {pastNights.length === 0 ? (
            <p className="gn-empty">No games played yet. They'll be listed here after your first night.</p>
          ) : (
            <>
              {visiblePast.map((night) => (
                <div className="gn-night" key={night.date}>
                  <h4 className="gn-night-date">
                    {prettyDate(night.date)}
                    <span className="gn-night-count">
                      {night.games.length} {night.games.length === 1 ? "game" : "games"}
                    </span>
                  </h4>
                  <ul className="tournament-list">{night.games.map(card)}</ul>
                </div>
              ))}
              {hiddenCount > 0 && (
                <div className="gn-more">
                  <button type="button" className="btn-more" onClick={() => setShowAllPast(true)}>
                    Show {hiddenCount} earlier {hiddenCount === 1 ? "night" : "nights"}
                  </button>
                </div>
              )}
            </>
          )}
        </div>
      </div>
    </section>
    <InstallPrompt />
    </>
  );
}
