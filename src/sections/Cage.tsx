import { useSearchParams } from "react-router-dom";
import Statistics from "./Statistics.tsx";
import HallOfFame from "./HallOfFame.tsx";

const TABS = [
  { key: "money", label: "💰 Money" },
  { key: "fame", label: "🏆 Hall of Fame" },
] as const;

// The Cage: all the club's numbers in one place, split into two tabs.
export default function Cage() {
  const [params, setParams] = useSearchParams();
  const tab = params.get("tab") === "fame" ? "fame" : "money";

  return (
    <>
      <div className="tabs" role="tablist" aria-label="The Cage">
        {TABS.map((t) => (
          <button
            key={t.key}
            type="button"
            role="tab"
            aria-selected={tab === t.key}
            className={`tab-btn${tab === t.key ? " active" : ""}`}
            onClick={() => setParams(t.key === "money" ? {} : { tab: t.key }, { replace: true })}
          >
            {t.label}
          </button>
        ))}
      </div>
      {tab === "fame" ? <HallOfFame /> : <Statistics />}
    </>
  );
}
