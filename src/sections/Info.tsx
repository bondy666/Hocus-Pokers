import { houseRules, venue } from "../data.ts";
import NotificationToggle from "../components/NotificationToggle.tsx";
import { HOW_IT_WORKS } from "./Home.tsx";

const GLOSSARY: { term: string; meaning: string }[] = [
  {
    term: "Buy-in",
    meaning: "The £10 you pay to join a game. It goes into the prize pool.",
  },
  {
    term: "Rebuy (or “bullet”)",
    meaning:
      "Paying another buy-in to get back in after losing your chips. Each one is a “bullet”, so someone who bought in three times fired three bullets.",
  },
  {
    term: "Prize pool",
    meaning: "All the buy-ins and rebuys for a game added together, shared between the top finishers.",
  },
  {
    term: "Trophy game",
    meaning:
      "The first game of the night. With 6 or more members playing, its winner earns a trophy and a win on the leaderboard.",
  },
  {
    term: "Profit / loss",
    meaning: "What a player has won minus what they've paid in. Green is up, red is down.",
  },
  {
    term: "Locked in",
    meaning: "A date that's been agreed and set up as a game night, with a name and a venue.",
  },
  {
    term: "Host",
    meaning: "The member whose place the night is played at. They make the rulings on the night.",
  },
];

export default function Info() {
  return (
    <>
      <section className="section" id="rules">
        <div className="section-inner">
          <h2 className="section-title">House Rules</h2>
          <p className="section-sub">Nine rules. Learn them, live by them.</p>

          <ol className="rules-grid">
            {houseRules.map((r, i) => (
              <li className="rule" key={r.title}>
                <span className="rule-num">{i + 1}</span>
                <h3 className="rule-title">{r.title}</h3>
                <p className="rule-body">{r.body}</p>
              </li>
            ))}
          </ol>
        </div>
      </section>

      <section className="section felt" id="info">
        <div className="section-inner">
          <h2 className="section-title">Good to know</h2>
          <p className="section-sub">How the nights and this site work.</p>

          <div className="info-block">
            <h3 className="gn-heading">The format</h3>
            <p className="info-text">{venue.buyIn}</p>
          </div>

          <div className="info-block">
            <h3 className="gn-heading">How this site works</h3>
            <ol className="guide-steps">
              {HOW_IT_WORKS.map((s, i) => (
                <li className="guide-step" key={s.title}>
                  <span className="guide-num">{i + 1}</span>
                  <strong>{s.title}</strong>
                  <p>{s.body}</p>
                </li>
              ))}
            </ol>
            <p className="info-text">
              Everything can be viewed without signing in. You only sign in (top right) to record or
              change things.
            </p>
          </div>

          <div className="info-block">
            <h3 className="gn-heading">What the words mean</h3>
            <dl className="glossary">
              {GLOSSARY.map((g) => (
                <div className="glossary-row" key={g.term}>
                  <dt>{g.term}</dt>
                  <dd>{g.meaning}</dd>
                </div>
              ))}
            </dl>
          </div>

          <div className="info-block" id="notifications">
            <h3 className="gn-heading">Notifications</h3>
            <NotificationToggle />
          </div>
        </div>
      </section>
    </>
  );
}
