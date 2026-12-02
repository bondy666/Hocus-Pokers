import { useEffect, useMemo, useState } from "react";
import { useClub } from "../ClubContext.ts";
import type { Member } from "../data.ts";
import {
  proposeDate,
  voteDate,
  removeDate,
  lockPlanningDate,
  toggleAttendee,
  loginUrl,
  type PlanningDate,
} from "../api.ts";

export const iso = (d: Date) =>
  `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;

export const prettyDate = (s: string) =>
  new Date(s).toLocaleDateString("en-GB", {
    weekday: "short",
    day: "numeric",
    month: "short",
    year: "numeric",
  });

// Opens the Game Nights screen scrolled to the night, with its live roster.
const NIGHT_URL = "https://hocuspokers.com/nights";

function buildWhatsAppText(d: PlanningDate): string {
  const players = d.voters.map((v) => v.name || v.email.split("@")[0]);
  const lines = [
    "♠️ Poker Night Locked In! ♠️",
    "",
    d.name ? `🃏 ${d.name}` : "🃏 Tournament night",
    `📅 ${prettyDate(d.date)}`,
  ];
  if (d.venue) lines.push(`📍 ${d.venue}`);
  lines.push("", `👥 Players (${players.length}):`);
  players.forEach((p) => lines.push(`• ${p}`));
  lines.push(
    "",
    "⏰ Any late entries? Register here:",
    `${NIGHT_URL}#night-${d.date}`,
    "",
    "First-time sign-in? p/w = <hocus pokers club pw>",
    "",
    "Bring Cash. ♠️♥️♣️♦️"
  );
  return lines.join("\n");
}

export function shareOnWhatsApp(d: PlanningDate) {
  const text = encodeURIComponent(buildWhatsAppText(d));
  window.open(`https://wa.me/?text=${text}`, "_blank", "noopener,noreferrer");
}

const WEEKDAYS = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];

// Club standard buy-in per bullet and the typical number of games in a night,
// used to estimate the minimum prize pool once a night is locked in.
const STANDARD_BUY_IN = 10;
export const GAMES_PER_NIGHT = 2;

export const estimatedPrizePool = (players: number): number =>
  players * STANDARD_BUY_IN * GAMES_PER_NIGHT;

const MONTHS = [
  "January", "February", "March", "April", "May", "June",
  "July", "August", "September", "October", "November", "December",
];

const NAME_ADJECTIVES = [
  "Midnight", "High Roller", "Felt", "Riverboat", "Aces High", "Full House",
  "Royal", "Bounty", "Deepstack", "Big Blind", "Last Longer", "All-In",
  "Pocket Rockets", "Chip Leader", "Dead Man's Hand", "Nut Flush",
];

const NAME_NOUNS = [
  "Freezeout", "Showdown", "Shootout", "Classic", "Brawl", "Rumble",
  "Throwdown", "Special", "Series", "Invitational", "Bonanza", "Bash",
  "Clash", "Deepstack", "Knockout",
];

const pick = <T,>(arr: T[]): T => arr[Math.floor(Math.random() * arr.length)];

function randomTournamentName(dateStr: string): string {
  const month = MONTHS[new Date(dateStr).getMonth()];
  const patterns = [
    () => `${month} ${pick(NAME_NOUNS)}`,
    () => `${pick(NAME_ADJECTIVES)} ${pick(NAME_NOUNS)}`,
    () => `The ${pick(NAME_ADJECTIVES)} ${pick(NAME_NOUNS)}`,
  ];
  return pick(patterns)();
}

// The date picker half of the Game Nights page: a calendar to propose dates
// and a card per proposed date to vote, mark who's in and lock the night in.
// The planning data is owned by the page (locked nights are shown there, next
// to the games) and handed down with a reload callback.
export default function Planner({
  dates,
  loading,
  loadError,
  load,
}: {
  dates: PlanningDate[];
  loading: boolean;
  loadError: string | null;
  load: () => Promise<void>;
}) {
  const { user, refresh, members } = useClub();

  const [actionErr, setErr] = useState<string | null>(null);
  const [busy, setBusy] = useState<number | "new" | null>(null);
  const err = actionErr ?? loadError;

  // A fresh load clears any earlier action error.
  useEffect(() => {
    setErr(null);
  }, [dates]);

  const today = new Date();
  const [cursor, setCursor] = useState({ y: today.getFullYear(), m: today.getMonth() });

  const byIso = useMemo(() => {
    const map = new Map<string, PlanningDate>();
    for (const d of dates) map.set(d.date, d);
    return map;
  }, [dates]);

  // Dates still up for discussion; locked-in nights live under "Coming up".
  const sorted = useMemo(
    () => dates.filter((d) => !d.locked).sort((a, b) => (a.date < b.date ? -1 : 1)),
    [dates]
  );

  const leader = useMemo(() => {
    const withVotes = dates.filter((d) => !d.locked && d.voteCount > 0);
    if (withVotes.length === 0) return null;
    return withVotes.sort((a, b) => b.voteCount - a.voteCount || (a.date < b.date ? -1 : 1))[0];
  }, [dates]);

  // ----- calendar grid -----
  const first = new Date(cursor.y, cursor.m, 1);
  const startWeekday = (first.getDay() + 6) % 7; // Monday = 0
  const daysInMonth = new Date(cursor.y, cursor.m + 1, 0).getDate();
  const cells: (Date | null)[] = [];
  for (let i = 0; i < startWeekday; i++) cells.push(null);
  for (let d = 1; d <= daysInMonth; d++) cells.push(new Date(cursor.y, cursor.m, d));
  while (cells.length % 7 !== 0) cells.push(null);

  const monthLabel = first.toLocaleDateString("en-GB", { month: "long", year: "numeric" });
  const todayIso = iso(today);

  const planUrl = "https://hocuspokers.com/plan";
  const whatsappShareUrl = useMemo(() => {
    const lines = ["🃏 Time to plan upcoming poker nights!"];
    if (sorted.length > 0) {
      lines.push("", "Proposed dates so far:");
      for (const d of sorted) {
        lines.push(
          `• ${prettyDate(d.date)} — ${d.voteCount} ${d.voteCount === 1 ? "vote" : "votes"}`
        );
      }
    } else {
      lines.push("", "No dates proposed yet — get in first!");
    }
    lines.push("", `Propose dates and vote here: ${planUrl}`);
    return `https://wa.me/?text=${encodeURIComponent(lines.join("\n"))}`;
  }, [sorted, planUrl]);

  const move = (delta: number) =>
    setCursor((c) => {
      const nm = c.m + delta;
      return { y: c.y + Math.floor(nm / 12), m: ((nm % 12) + 12) % 12 };
    });

  const handleDayClick = async (d: Date) => {
    const key = iso(d);
    if (key < todayIso) return; // no past dates
    const existing = byIso.get(key);
    if (existing) {
      if (existing.locked) return; // locked-in nights don't accept votes
      // Signed-in members get a one-tap vote; everyone else adds themselves via
      // the per-member buttons on the date card below (no login needed).
      if (user) await handleVote(existing.id);
      return;
    }
    try {
      setBusy("new");
      await proposeDate({ date: key });
      await load();
    } catch (e: any) {
      setErr(e.message || "Couldn't propose that date.");
    } finally {
      setBusy(null);
    }
  };

  const handleVote = async (id: number) => {
    if (!user) {
      window.location.href = loginUrl("aad", "/nights");
      return;
    }
    try {
      setBusy(id);
      await voteDate(id);
      await load();
    } catch (e: any) {
      setErr(e.message || "Couldn't record your vote.");
    } finally {
      setBusy(null);
    }
  };

  const handleRemove = async (id: number) => {
    if (!confirm("Remove this proposed date? It will be removed for everyone.")) return;
    try {
      setBusy(id);
      await removeDate(id);
      await load();
    } catch (e: any) {
      setErr(e.message || "Couldn't remove that date.");
    } finally {
      setBusy(null);
    }
  };

  return (
    <>
        <ol className="step-list">
          <li>Tap a free day on the calendar to suggest it.</li>
          <li>On the date's card, tap everyone who can make it.</li>
          <li>Once a date is agreed, press <strong>Lock in this date</strong>.</li>
        </ol>
        <p className="step-hint">No sign-in needed for any of this.</p>

        {err && <p className="admin-note err" style={{ textAlign: "center" }}>{err}</p>}

        {leader && (
          <div className="plan-leader">
            <span className="plan-leader-tag">Front-runner</span>
            <span className="plan-leader-date">{prettyDate(leader.date)}</span>
            <span className="plan-leader-votes">
              {leader.voteCount} {leader.voteCount === 1 ? "vote" : "votes"}
            </span>
          </div>
        )}

        <div className="plan-grid">
          <div className="plan-calendar">
            <div className="cal-head">
              <button type="button" className="btn-ghost" onClick={() => move(-1)} aria-label="Previous month">
                ‹
              </button>
              <span className="cal-month">{monthLabel}</span>
              <button type="button" className="btn-ghost" onClick={() => move(1)} aria-label="Next month">
                ›
              </button>
            </div>
            <div className="cal-weekdays">
              {WEEKDAYS.map((w) => (
                <span key={w}>{w}</span>
              ))}
            </div>
            <div className="cal-days">
              {cells.map((d, i) => {
                if (!d) return <span key={i} className="cal-cell empty" />;
                const key = iso(d);
                const cand = byIso.get(key);
                const past = key < todayIso;
                const cls = [
                  "cal-cell",
                  past ? "past" : "",
                  cand ? "candidate" : "",
                  cand?.votedByMe ? "voted" : "",
                  cand?.locked ? "locked" : "",
                  key === todayIso ? "today" : "",
                ]
                  .filter(Boolean)
                  .join(" ");
                return (
                  <button
                    key={i}
                    type="button"
                    className={cls}
                    disabled={past || (cand?.locked ?? false)}
                    onClick={() => handleDayClick(d)}
                    title={
                      cand?.locked
                        ? "Locked in — voting closed"
                        : cand
                          ? `${cand.voteCount} vote(s)`
                          : "Propose this date"
                    }
                  >
                    <span className="cal-num">{d.getDate()}</span>
                    {cand?.locked ? (
                      <span className="cal-lock" aria-hidden="true">🔒</span>
                    ) : (
                      cand && <span className="cal-votes">{cand.voteCount}</span>
                    )}
                  </button>
                );
              })}
            </div>
            <p className="cal-hint">
              A number on a day is how many players can make it. 🔒 means that night is locked in.
            </p>
          </div>

          <div className="plan-list">
            {loading ? (
              <p className="stats-note">Loading proposed dates…</p>
            ) : sorted.length === 0 ? (
              <p className="stats-note">
                No dates being discussed yet. Tap a day on the calendar to suggest one.
              </p>
            ) : (
              sorted.map((d) => (
                <PlanDateCard
                  key={d.id}
                  d={d}
                  members={members}
                  isLeader={leader?.id === d.id}
                  busy={busy === d.id}
                  signedIn={!!user}
                  onVote={() => handleVote(d.id)}
                  onRemove={() => handleRemove(d.id)}
                  onToggleMember={async (memberId) => {
                    try {
                      setBusy(d.id);
                      await toggleAttendee(d.id, memberId);
                      await load();
                    } catch (e: any) {
                      setErr(e.message || "Couldn't update the roster.");
                    } finally {
                      setBusy(null);
                    }
                  }}
                  onSetup={async (name, venue, host) => {
                    try {
                      setBusy(d.id);
                      await lockPlanningDate(d.id, { name, venue, host });
                      await load();
                      await refresh();
                    } catch (e: any) {
                      setErr(e.message || "Couldn't lock in the tournament.");
                    } finally {
                      setBusy(null);
                    }
                  }}
                />
              ))
            )}
          </div>
        </div>

        <div className="plan-share">
          <a
            className="btn-whatsapp"
            href={whatsappShareUrl}
            target="_blank"
            rel="noopener noreferrer"
          >
            <span aria-hidden="true">💬</span> Ask the group on WhatsApp
          </a>
        </div>
    </>
  );
}

interface CardProps {
  d: PlanningDate;
  members: Member[];
  isLeader: boolean;
  busy: boolean;
  signedIn: boolean;
  onVote: () => void;
  onRemove: () => void;
  onToggleMember: (memberId: string) => void;
  onSetup: (name: string, venue: string, host: string) => void;
}

function PlanDateCard({
  d,
  members,
  isLeader,
  busy,
  signedIn,
  onVote,
  onRemove,
  onToggleMember,
  onSetup,
}: CardProps) {
  const [setup, setSetup] = useState(false);
  const [name, setName] = useState(() => randomTournamentName(d.date));
  const [venue, setVenue] = useState("The Card Room, Ealing");
  const [hostId, setHostId] = useState("");
  const hostName = hostId ? (members.find((m) => m.id === hostId)?.name ?? "") : "";

  // A member is "in" if they've been added to this date's roster, matched by
  // their user id or (as a fallback) their email.
  const presentIds = useMemo(() => {
    const ids = new Set<string>();
    for (const v of d.voters) {
      if (v.userId) ids.add(v.userId);
    }
    for (const m of members) {
      if (m.email && d.voters.some((v) => v.email.toLowerCase() === m.email!.toLowerCase())) {
        ids.add(m.id);
      }
    }
    return ids;
  }, [d.voters, members]);

  const handleMemberSelect = (memberId: string) => {
    setHostId(memberId);
    if (!memberId) return;
    const member = members.find((m) => m.id === memberId);
    if (member) setVenue(member.location || member.name);
  };

  return (
    <div className={`plan-card ${isLeader ? "leader" : ""}`}>
      <div className="plan-card-head">
        <div>
          <div className="plan-card-date">{prettyDate(d.date)}</div>
          {isLeader && <span className="plan-badge">Most popular</span>}
        </div>
        {signedIn ? (
          <button
            type="button"
            className={`vote-btn ${d.votedByMe ? "on" : ""}`}
            onClick={onVote}
            disabled={busy}
            title={d.votedByMe ? "You're in — tap to change" : "Mark yourself as available"}
          >
            {d.votedByMe ? "✓ I'm in" : "I can make it"}
            <span className="vote-count">{d.voteCount}</span>
          </button>
        ) : (
          <span className="vote-tally">
            {d.voteCount} {d.voteCount === 1 ? "player" : "players"} in
          </span>
        )}
      </div>

      {members.length > 0 && (
        <div className="plan-attendees">
          <p className="plan-attendees-hint">
            Who can make it? Tap a name to add or remove them.
          </p>
          <div className="plan-attendee-grid">
            {members.map((m) => {
              const inGame = presentIds.has(m.id);
              return (
                <button
                  type="button"
                  key={m.id}
                  className={`attendee-btn ${inGame ? "in" : ""}`}
                  onClick={() => onToggleMember(m.id)}
                  disabled={busy}
                  aria-pressed={inGame}
                  title={inGame ? `Remove ${m.name}` : `Add ${m.name}`}
                >
                  <span className="attendee-check" aria-hidden="true">
                    {inGame ? "✓" : "+"}
                  </span>
                  {m.name}
                </button>
              );
            })}
          </div>
        </div>
      )}

      {d.voters.length > 0 && (
        <div className="plan-voters">
          {d.voters.map((v) => (
            <span className="voter-chip" key={v.email}>
              {v.name || v.email.split("@")[0]}
            </span>
          ))}
        </div>
      )}

      <div className="plan-card-actions">
          {!setup ? (
            <>
              <button type="button" className="btn-save" onClick={() => setSetup(true)}>
                Lock in this date
              </button>
              <button type="button" className="btn-danger" onClick={onRemove} disabled={busy}>
                Remove date
              </button>
            </>
          ) : (
            <div className="plan-setup">
              <label>
                Tournament name
                <div className="plan-name-row">
                  <input
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    placeholder="e.g. August Freezeout"
                  />
                  <button
                    type="button"
                    className="btn-ghost"
                    title="Suggest another name"
                    onClick={() => setName(randomTournamentName(d.date))}
                  >
                    🎲
                  </button>
                </div>
              </label>
              <label>
                Venue
                <input value={venue} onChange={(e) => setVenue(e.target.value)} />
              </label>
              <label>
                Or use a member's address
                <select
                  value={hostId}
                  onChange={(e) => handleMemberSelect(e.target.value)}
                >
                  <option value="">Select a member…</option>
                  {members.map((m) => (
                    <option key={m.id} value={m.id}>
                      {m.name}
                      {m.location ? ` — ${m.location}` : ""}
                    </option>
                  ))}
                </select>
              </label>
              {hostName && (
                <p className="plan-setup-host">
                  <span aria-hidden>🏠</span> Hosted by <strong>{hostName}</strong>
                  {venue ? ` — ${venue}` : ""}
                </p>
              )}
              <p className="plan-setup-note">
                {d.voters.length} player{d.voters.length === 1 ? "" : "s"} agreed they can make it.
              </p>
              <div className="plan-card-actions">
                <button
                  type="button"
                  className="btn-save"
                  disabled={busy || !name.trim()}
                  onClick={() => onSetup(name.trim(), venue.trim(), hostName)}
                >
                  Lock in night
                </button>
                <button type="button" className="btn-ghost" onClick={() => setSetup(false)}>
                  Back
                </button>
              </div>
            </div>
          )}
      </div>
    </div>
  );
}
