import { useMemo } from "react";
import BarList from "../../shared/components/BarList.jsx";
import Figures from "../../shared/components/Figures.jsx";
import RatingChart from "../../shared/components/RatingChart.jsx";
import { formatKr, plural } from "../../shared/format.js";
import { formatAverage } from "../../shared/stats.js";
import { wineStats } from "../wineStats.js";
import { wineDot } from "../wineText.js";
import WineRow from "./WineRow.jsx";

const MAX_DUE = 5;

export default function WineStats({ wines, onOpen }) {
  const s = useMemo(() => wineStats(wines), [wines]);
  const types = s.types.rows.map((r) => ({ ...r, dot: wineDot(r.label) }));
  const { value, drink } = s;

  return (
    <>
      <Figures
        items={[
          { label: "Viner", value: s.count },
          { label: "Flasker", value: s.bottles },
          { label: "Snittvurdering", value: formatAverage(s.rating.average) },
        ]}
      />
      {(s.wishOnly > 0 || s.wantAgain > 0) && (
        <p className="chart-note figures-note">
          {[
            s.wishOnly > 0 ? `${s.wishOnly} bare på ønskelisten (ikke talt med her)` : null,
            s.wantAgain > 0 ? `${s.wantAgain} du vil ha igjen` : null,
          ]
            .filter(Boolean)
            .join(" · ")}
        </p>
      )}

      {value.priced > 0 && (
        <section className="chart">
          <h2 className="t-name">Verdi i kjelleren</h2>
          <p className="t-num">{formatKr(value.total)}</p>
          <p className="chart-note">
            Etter oppgitt pris på {value.priced} av {plural(value.units, "flaske", "flasker")}
          </p>
        </section>
      )}

      {drink.known > 0 && (
        <>
          <BarList
            title={`Drikkevindu ${drink.year}`}
            rows={drink.rows}
            note="Talt i flasker"
          />
          {drink.due.length > 0 && (
            <section className="chart-list">
              <h2 className="t-name pad">Drikk først</h2>
              <ul className="list">
                {drink.due.slice(0, MAX_DUE).map((w) => (
                  <li key={w.id}>
                    <WineRow wine={w} onOpen={onOpen} />
                  </li>
                ))}
              </ul>
              {drink.due.length > MAX_DUE && (
                <p className="chart-note pad">Viser {MAX_DUE} av {drink.due.length} viner.</p>
              )}
            </section>
          )}
        </>
      )}

      <RatingChart rating={s.rating} one="vin" many="viner" />
      <BarList title="Type" rows={types} missing={s.types.missing} />
      <BarList title="Land" rows={s.countries.rows} missing={s.countries.missing} />
      <BarList title="Område" rows={s.regions.rows} missing={s.regions.missing} />
      <BarList
        title="Druer"
        rows={s.grapes.rows}
        missing={s.grapes.missing}
        note="En vin med flere druer telles for hver"
      />
    </>
  );
}
