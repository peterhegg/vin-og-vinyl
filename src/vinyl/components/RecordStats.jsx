import { useMemo } from "react";
import BarList from "../../shared/components/BarList.jsx";
import Figures from "../../shared/components/Figures.jsx";
import RatingChart from "../../shared/components/RatingChart.jsx";
import { formatKr, plural } from "../../shared/format.js";
import { formatAverage } from "../../shared/stats.js";
import { recordStats } from "../recordStats.js";

export default function RecordStats({ records }) {
  const s = useMemo(() => recordStats(records), [records]);
  const values = [
    { label: "Anslått verdi", ...s.estimated },
    { label: "Betalt", ...s.paid },
  ].filter((v) => v.priced > 0);

  return (
    <>
      <Figures
        items={[
          { label: "Plater", value: s.count },
          { label: "Vurdert", value: s.rating.rated },
          { label: "Snittvurdering", value: formatAverage(s.rating.average) },
        ]}
      />
      {s.wish > 0 && <p className="chart-note figures-note">{s.wish} på ønskelisten (ikke talt med her)</p>}

      {values.length > 0 && (
        <section className="chart">
          <h2 className="t-name">Verdi</h2>
          <dl className="values">
            {values.map((v) => (
              <div key={v.label}>
                <dt>
                  {v.label}
                  <span className="chart-note">
                    {v.priced} av {plural(v.units, "plate", "plater")}
                  </span>
                </dt>
                <dd className="t-title">{formatKr(v.total)}</dd>
              </div>
            ))}
          </dl>
        </section>
      )}

      <RatingChart rating={s.rating} one="plate" many="plater" />
      <BarList
        title="Sjanger"
        rows={s.genres.rows}
        missing={s.genres.missing}
        note="En plate med flere sjangre telles for hver"
      />
      <BarList title="Stil" rows={s.styles.rows} missing={s.styles.missing} />
      <BarList title="Tiår" rows={s.decades.rows} missing={s.decades.missing} />
      <BarList title="Format" rows={s.formats.rows} missing={s.formats.missing} />
      <BarList title="Tilstand på plata" rows={s.grades.rows} missing={s.grades.missing} />
      <BarList title="Utgivelsesland" rows={s.countries.rows} missing={s.countries.missing} />
    </>
  );
}
