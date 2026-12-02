import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import {
  CLUB,
  headlineStats,
  gbp,
  venue,
  venueLine,
  nextScheduleLine,
  nextTournament,
  winnerName,
  type Tournament,
} from "../data.ts";
import { useClub } from "../ClubContext.ts";
import { getPlanning, type PlanningDate } from "../api.ts";
import BanterBox from "../components/BanterBox.tsx";
import InstallPrompt from "../components/InstallPrompt.tsx";
import { iso, prettyDate } from "./PlanNight.tsx";
import { nightIsOver } from "./Tournaments.tsx";

const GUIDE_KEY = "hp-guide-dismissed";

export const HOW_IT_WORKS = [
  {
    title: "Pick a date",
    body: "Suggest dates on Game Nights and tap who can make it. When one is agreed, lock it in.",
  },
  {
    title: "Play and record",
    body: "On the night, start the game, then tap each player to record their buy-ins, finishing place and winnings.",
  },
  {
    title: "See the standings",
    body: "The leaderboard, player profiles and money stats all update themselves from the results.",
  },
];

export default function Home() {
  const { members, tournaments } = useClub();
  const stats = headlineStats(members, tournaments);
  const cards = [
    { value: String(stats.members), label: "Members" },
    { value: String(stats.gamesPlayed), label: "Nights played" },
    { value: gbp(stats.prizePool), label: "Prize pool tracked" },
    { value: String(stats.years), label: "Years running" },
  ];

  // Proposed dates and locked-in nights, for the "what's on" panel.
  const [dates, setDates] = useState<PlanningDate[] | null>(null);
  useEffect(() => {
    let active = true;
    getPlanning()
      .then((d) => {
        if (active) setDates(d);
      })
      .catch(() => {
        if (active) setDates([]);
      });
    return () => {
      active = false;
    };
  }, []);

  const [guideOpen, setGuideOpen] = useState(() => {
    try {
      return localStorage.getItem(GUIDE_KEY) !== "1";
    } catch {
      return true;
    }
  });
  const dismissGuide = () => {
    setGuideOpen(false);
    try {
      localStorage.setItem(GUIDE_KEY, "1");
    } catch {
      /* private browsing — the guide just shows again next time */
    }
  };

  const todayIso = iso(new Date());

  // The headline game of the most recent night played: its first game, which
  // is the trophy game.
  const idNum = (id: string) => Number(id.match(/\d+/g)?.join("") ?? 0);
  const last =
    [...tournaments]
      .filter((t) => t.status === "complete")
      .sort((a, b) =>
        a.date !== b.date ? (a.date > b.date ? -1 : 1) : idNum(a.id) - idNum(b.id)
      )[0] ?? null;

  const next = nextTournament(tournaments);
  const details = [
    {
      label: "Address",
      value: next ? venueLine(next) : last ? venueLine(last) : "Agreed for each night",
      icon: "📍",
    },
    { label: "Schedule", value: nextScheduleLine(tournaments), icon: "🗓️" },
    { label: "Buy-in format", value: venue.buyIn, icon: "💷" },
  ];

  return (
    <>
      <section className="hero" id="hero">
        <div className="hero-inner">
          <img className="hero-logo" src="/logo.png" alt="Hocus Pokers club logo" width={132} height={132} />
          <p className="hero-eyebrow">Est. {CLUB.foundedYear} · {CLUB.location}</p>
          <h1 className="hero-title">
            {CLUB.name}
            <span className="hero-suits">♠ ♥ ♣ ♦</span>
          </h1>
          <p className="hero-tagline">{CLUB.tagline}</p>

          <NowPanel tournaments={tournaments} dates={dates} todayIso={todayIso} />

          {guideOpen && (
            <div className="guide">
              <div className="guide-head">
                <h2 className="guide-title">New here? It works in three steps</h2>
                <button type="button" className="guide-close" onClick={dismissGuide}>
                  Got it ✕
                </button>
              </div>
              <ol className="guide-steps">
                {HOW_IT_WORKS.map((s, i) => (
                  <li className="guide-step" key={s.title}>
                    <span className="guide-num">{i + 1}</span>
                    <strong>{s.title}</strong>
                    <p>{s.body}</p>
                  </li>
                ))}
              </ol>
              <p className="guide-foot">
                Looking around needs no sign-in. You only sign in to record or change things.
              </p>
            </div>
          )}

          <div className="stat-row">
            {cards.map((c) => (
              <div className="stat-card" key={c.label}>
                <div className="stat-value">{c.value}</div>
                <div className="stat-label">{c.label}</div>
              </div>
            ))}
          </div>
        </div>
      </section>

      <section className="section home-lower" id="clubhouse">
        <div className="section-inner">
          {last && (
            <div className="night-card previous home-last">
              <span className="night-kicker">Last result</span>
              <h4 className="night-name">{last.name}</h4>
              <p className="night-date">{prettyDate(last.date)}</p>
              <p className="night-venue">{last.venue}</p>
              <div className="night-stats">
                <div>
                  <span className="night-val">{winnerName(members, last.winnerId)}</span>
                  <span className="night-lbl">Winner</span>
                </div>
                <div>
                  <span className="night-val">{last.players}</span>
                  <span className="night-lbl">Players</span>
                </div>
                <div>
                  <span className="night-val">{gbp(last.prizePool)}</span>
                  <span className="night-lbl">Prize pool</span>
                </div>
              </div>
              <Link className="home-link" to="/players">
                See the leaderboard ›
              </Link>
            </div>
          )}

          <BanterBox />

          <div className="cardroom-panel felt home-venue">
            <h3 className="cardroom-name">{venue.name}</h3>
            <dl className="cardroom-details">
              {details.map((d) => (
                <div className="cardroom-row" key={d.label}>
                  <dt>
                    <span className="cardroom-icon">{d.icon}</span>
                    {d.label}
                  </dt>
                  <dd>{d.value}</dd>
                </div>
              ))}
            </dl>
          </div>
        </div>
      </section>

      <InstallPrompt />
    </>
  );
}

// The one thing a visitor most likely wants right now, with a single button:
// the game in progress, tonight's night, the next booked night, or planning.
function NowPanel({
  tournaments,
  dates,
  todayIso,
}: {
  tournaments: Tournament[];
  dates: PlanningDate[] | null;
  todayIso: string;
}) {
  const live = tournaments.find((t) => t.status === "live" && !nightIsOver(t.date));
  const locked = (dates ?? [])
    .filter((d) => d.locked && d.date >= todayIso)
    .sort((a, b) => (a.date < b.date ? -1 : 1));
  const proposed = (dates ?? []).filter((d) => !d.locked && d.date >= todayIso);
  const playedToday = tournaments.some((t) => t.date === todayIso);

  let kicker: string;
  let title: string;
  let detail: string;
  let button: string;
  let to: string;
  let isLive = false;

  if (live) {
    isLive = true;
    kicker = "Happening now";
    title = live.name;
    detail = `Game in progress at ${live.venue}.`;
    button = "Go to tonight's game";
    to = "/nights";
  } else if (playedToday) {
    kicker = "Tonight";
    title = "Game night is under way";
    detail = "See tonight's results or start the next game.";
    button = "Go to tonight's games";
    to = "/nights";
  } else if (locked[0]) {
    const n = locked[0];
    const tonight = n.date === todayIso;
    const who = `${n.voters.length} ${n.voters.length === 1 ? "player" : "players"} in`;
    kicker = tonight ? "Tonight" : "Next game night";
    title = n.name || "Poker Night";
    detail = `${tonight ? "Tonight" : prettyDate(n.date)}${n.venue ? ` · ${n.venue}` : ""} · ${who}`;
    button = tonight ? "Start tonight's game" : "See who's in";
    to = "/nights";
  } else if (dates === null) {
    kicker = "Next game night";
    title = "Checking the diary…";
    detail = "";
    button = "Go to Game Nights";
    to = "/nights";
  } else if (proposed.length > 0) {
    kicker = "Next game night";
    title = "Dates are being picked";
    detail = `${proposed.length} ${proposed.length === 1 ? "date has" : "dates have"} been suggested. Say which you can make.`;
    button = "Choose dates";
    to = "/nights#plan";
  } else {
    kicker = "Next game night";
    title = "Nothing planned yet";
    detail = "Suggest a date and see who's in. It takes a minute.";
    button = "Pick a date";
    to = "/nights#plan";
  }

  return (
    <div className={`now-panel${isLive ? " live" : ""}`}>
      <span className="now-kicker">
        {isLive && <span className="live-dot" />}
        {kicker}
      </span>
      <h2 className="now-title">{title}</h2>
      {detail && <p className="now-detail">{detail}</p>}
      <Link className="now-btn" to={to}>
        {button}
      </Link>
    </div>
  );
}
