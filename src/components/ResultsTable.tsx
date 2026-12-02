import { useEffect, useState } from "react";
import { getResults, updateResult, deleteResult, type ResultRow } from "../api.ts";

// The full results of one game as a table, with every row editable. This is
// the place to fix a mistake after the night: correct a place or an amount, or
// delete a result that should never have been recorded.
export default function ResultsTable({
  tournamentId,
  onChanged,
}: {
  tournamentId: string;
  onChanged: () => Promise<void>;
}) {
  const [rows, setRows] = useState<ResultRow[] | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    setError(null);
    getResults(tournamentId)
      .then((r) => {
        if (active) setRows(r);
      })
      .catch((e) => {
        if (active) setError((e as Error).message);
      });
    return () => {
      active = false;
    };
  }, [tournamentId]);

  async function afterChange() {
    setError(null);
    try {
      setRows(await getResults(tournamentId));
    } catch (e) {
      setError((e as Error).message);
    }
    await onChanged();
  }

  if (error) return <p className="admin-note err">{error}</p>;
  if (!rows) return <p className="results-empty">Loading results…</p>;
  if (rows.length === 0) {
    return (
      <p className="results-empty">
        No results recorded yet — tap a player above to add theirs.
      </p>
    );
  }

  return (
    <div className="results-table">
      <div className="results-head">
        <span>Player</span>
        <span>Place</span>
        <span>Paid in</span>
        <span>Won</span>
        <span>Profit</span>
        <span></span>
      </div>
      {rows.map((r) => (
        <ResultRowItem key={r.id} row={r} afterChange={afterChange} />
      ))}
    </div>
  );
}

function ResultRowItem({ row, afterChange }: { row: ResultRow; afterChange: () => Promise<void> }) {
  const [editing, setEditing] = useState(false);
  const [form, setForm] = useState<{ finishPlace?: number; buyInTotal: number; cashOut: number }>({
    finishPlace: row.finish_place ?? undefined,
    buyInTotal: Number(row.buy_in_total),
    cashOut: Number(row.cash_out),
  });
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function save() {
    setBusy(true);
    setError(null);
    try {
      await updateResult(row.id, {
        finishPlace: form.finishPlace ? Number(form.finishPlace) : undefined,
        buyInTotal: Number(form.buyInTotal) || 0,
        cashOut: Number(form.cashOut) || 0,
      });
      setEditing(false);
      await afterChange();
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setBusy(false);
    }
  }

  async function remove() {
    if (!confirm(`Delete ${row.user_name}'s result?`)) return;
    setBusy(true);
    setError(null);
    try {
      await deleteResult(row.id);
      await afterChange();
    } catch (e) {
      setError((e as Error).message);
      setBusy(false);
    }
  }

  if (editing) {
    return (
      <div className="results-row editing">
        <span>{row.user_name}</span>
        <input
          type="number"
          aria-label="Finishing place"
          value={form.finishPlace ?? ""}
          onChange={(e) =>
            setForm({ ...form, finishPlace: e.target.value ? Number(e.target.value) : undefined })
          }
        />
        <input
          type="number"
          aria-label="Paid in (£)"
          value={Number.isNaN(form.buyInTotal) ? "" : form.buyInTotal}
          onChange={(e) =>
            setForm({ ...form, buyInTotal: e.target.value === "" ? NaN : Number(e.target.value) })
          }
        />
        <input
          type="number"
          aria-label="Won (£)"
          value={Number.isNaN(form.cashOut) ? "" : form.cashOut}
          onChange={(e) =>
            setForm({ ...form, cashOut: e.target.value === "" ? NaN : Number(e.target.value) })
          }
        />
        <span>{(Number(form.cashOut) || 0) - (Number(form.buyInTotal) || 0)}</span>
        <span className="results-actions">
          <button className="chip-btn" title="Save" onClick={save} disabled={busy}>
            ✓
          </button>
          <button className="chip-btn" title="Cancel" onClick={() => setEditing(false)} disabled={busy}>
            ✕
          </button>
        </span>
        {error && <span className="chip-err">{error}</span>}
      </div>
    );
  }

  const net = Number(row.net);
  return (
    <div className="results-row">
      <span>{row.user_name}</span>
      <span>{row.finish_place ?? "—"}</span>
      <span>£{Number(row.buy_in_total)}</span>
      <span>£{Number(row.cash_out)}</span>
      <span className={net >= 0 ? "pos" : "neg"}>
        {net >= 0 ? "+" : "-"}£{Math.abs(net)}
      </span>
      <span className="results-actions">
        <button className="chip-btn" title="Edit this result" onClick={() => setEditing(true)} disabled={busy}>
          ✎
        </button>
        <button className="chip-btn" title="Delete this result" onClick={remove} disabled={busy}>
          🗑
        </button>
      </span>
      {error && <span className="chip-err">{error}</span>}
    </div>
  );
}
