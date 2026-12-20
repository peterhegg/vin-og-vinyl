import { useState } from "react";
import Chip from "../../shared/components/Chip.jsx";
import IconButton from "../../shared/components/IconButton.jsx";
import { plural } from "../../shared/format.js";
import { FOOD } from "../food.js";
import { MAX_MOODS, MOODS, moodById, moodRange } from "../energy.js";
import { NO_GENRE, PRICE_RANGES, formatTime, parseTime, resolveAnswers, suggestedBottles } from "../plan.js";
import { STEP, moodTimes } from "../wizard.js";
import { BigStepper, CheckRow, OptionRow, SwitchRow } from "./Controls.jsx";
import Reorder from "./Reorder.jsx";

const START_TIMES = ["17:00", "18:00", "19:00", "20:00", "21:00"];

const QUESTION = {
  [STEP.GUESTS]: ["Hvor mange blir dere?", "Teller med deg selv."],
  [STEP.WHEN]: ["Når og hvor lenge?", null],
  [STEP.FOOD]: ["Hva spiser dere?", "Velg alt som passer."],
  [STEP.BOTTLES]: ["Hvor mange flasker skal du kjøpe inn?", null],
  [STEP.PRICE]: ["Hva kan en flaske koste?", "Gjelder flasken som kjøpes inn."],
  [STEP.GENRES]: ["Hvilken musikk?", "Fra samlingen din. Velg en eller flere."],
  [STEP.MOODS]: ["Hvordan skal kvelden gå?", "Legg stemningene i rekkefølge. Dra for å flytte."],
  [STEP.DECADES]: ["Hvilke tiår?", "Fra samlingen din. Velg ett eller flere."],
  [STEP.ARTISTS]: ["Artister gjestene liker?", "Skriv navn, eller velg fra samlingen."],
};

/** The hours as "4" or "4,5". */
const hoursText = (h) => String(h).replace(".", ",");

const toggle = (list, value) => (list.includes(value) ? list.filter((x) => x !== value) : [...list, value]);

/** The control for one question. `a` is the resolved answers, `set(patch)` stores. */
export default function StepControl({ step, a, set, facts, aiOn, online }) {
  switch (step) {
    case STEP.GUESTS:
      return <BigStepper label="Antall personer" value={a.guests} unit={a.guests === 1 ? "person" : "personer"} min={1} max={20} onChange={(guests) => set({ guests })} />;

    case STEP.WHEN:
      return <WhenControl a={a} set={set} />;

    case STEP.FOOD:
      return (
        <>
          <div className="chip-wrap">
            {FOOD.map((f) => (
              <Chip key={f.id} pressed={a.food.includes(f.id)} onClick={() => set({ food: toggle(a.food, f.id) })}>
                {f.label}
              </Chip>
            ))}
          </div>
          <div className="field">
            <label htmlFor="kv-food-text">Annet</label>
            <input id="kv-food-text" value={a.foodText} maxLength={100} placeholder="F.eks. tapas" onChange={(e) => set({ foodText: e.target.value })} />
          </div>
        </>
      );

    case STEP.BOTTLES: {
      const need = suggestedBottles(a.guests, a.hours);
      const s = a.wineSources;
      return (
        <>
          <BigStepper label="Flasker å kjøpe" value={a.buyBottles} unit={a.buyBottles === 1 ? "flaske" : "flasker"} min={0} max={20} onChange={(buyBottles) => set({ buyBottles })} />
          <p className="t-meta kv-hint">
            Kvelden trenger ca. {plural(need, "flaske", "flasker")} til {plural(a.guests, "person", "personer")} i {hoursText(a.hours)} {a.hours === 1 ? "time" : "timer"}.
          </p>
          <div className="kv-checks">
            <CheckRow
              title="Hent fra Vinkjelleren"
              sub={facts.cellarBottles ? `${plural(facts.cellarBottles, "flaske", "flasker")} · fyller resten av kvelden` : "Ingen flasker ennå"}
              checked={s.cellar}
              onChange={(cellar) => set({ wineSources: { ...s, cellar } })}
            />
            <CheckRow
              title="Hent fra listen"
              sub={`Viner du har gitt 7 eller mer · ${facts.topWines}`}
              checked={s.list}
              onChange={(list) => set({ wineSources: { ...s, list } })}
            />
            <CheckRow
              title="Finn nye fra Vinmonopolet"
              sub={aiOn === false ? "Er ikke slått på i appen akkurat nå." : online === false ? "Krever nett. Bruker en AI-forbedring." : "Forslag fra AI, sjekket i Vinmonopolets søk. Krever nett. Bruker en AI-forbedring."}
              checked={s.newAtVinmonopolet && aiOn !== false}
              disabled={aiOn === false}
              onChange={(newAtVinmonopolet) => set({ wineSources: { ...s, newAtVinmonopolet } })}
            />
          </div>
        </>
      );
    }

    case STEP.PRICE:
      return (
        <div className="kv-ctl-flush">
          <div className="kv-opts" role="radiogroup" aria-label="Pris per flaske">
            {PRICE_RANGES.map((p) => (
              <OptionRow key={p.id} short title={p.label} checked={a.pricePerBottle === p.id} onSelect={() => set({ pricePerBottle: p.id })} />
            ))}
          </div>
          <p className="pad t-meta soft" style={{ marginTop: 12 }}>
            Prisen er den du så da vinen ble lagt inn. Den kan ha endret seg.
          </p>
        </div>
      );

    case STEP.GENRES:
      return (
        <>
          {facts.genres.length === 0 && <p className="t-body soft">Ingen plater med sjanger ennå. Da tas alle med.</p>}
          <div className="chip-wrap">
            {facts.genres.map((g) => (
              <Chip key={g.name} pressed={a.genres.includes(g.name)} onClick={() => set({ genres: toggle(a.genres, g.name) })}>
                {g.name === NO_GENRE ? g.label : g.name} <span className="kv-count">{g.count}</span>
              </Chip>
            ))}
          </div>
          <p className="t-meta soft">{a.genres.length ? "Bare plater i valgte sjangre, så langt de rekker." : "Ingen valgt: alle plater er med."}</p>
          <SwitchRow
            title="Ta med fra ønskelisten"
            sub={facts.wishRecords ? `${plural(facts.wishRecords, "plate", "plater")} · merkes «Må kjøpes»` : "Ingen plater på ønskelisten"}
            on={a.wishlistRecords}
            onChange={(wishlistRecords) => set({ wishlistRecords })}
          />
        </>
      );

    case STEP.MOODS:
      return <MoodsControl a={a} set={set} />;

    case STEP.DECADES:
      return (
        <>
          {facts.decades.length === 0 && <p className="t-body soft">Ingen plater med årstall ennå. Da tas alle med.</p>}
          <div className="chip-wrap">
            {facts.decades.map((d) => (
              <Chip key={d.decade} pressed={a.decades.includes(d.decade)} onClick={() => set({ decades: toggle(a.decades, d.decade) })}>
                {d.decade}-tallet <span className="kv-count">{d.count}</span>
              </Chip>
            ))}
          </div>
          <p className="t-meta soft">Tiåret gir plusspoeng; plater fra andre tiår kan fortsatt være med.</p>
        </>
      );

    case STEP.ARTISTS:
      return <ArtistsControl a={a} set={set} facts={facts} />;

    default:
      return null;
  }
}

export const questionOf = (step) => QUESTION[step] ?? ["", null];

function WhenControl({ a, set }) {
  const custom = !START_TIMES.includes(a.start);
  const [other, setOther] = useState(custom);
  const end = parseTime(a.start) + a.hours * 60;
  return (
    <>
      <div className="group" role="group" aria-label="Starter">
        <span className="field-label">Starter</span>
        <div className="chip-wrap">
          {START_TIMES.map((t) => (
            <Chip key={t} pressed={!other && a.start === t} onClick={() => (setOther(false), set({ start: t }))}>
              {t}
            </Chip>
          ))}
          <Chip pressed={other} onClick={() => setOther(true)}>
            Annen
          </Chip>
        </div>
        {other && (
          <div className="field">
            <label htmlFor="kv-start">Starttid</label>
            <input id="kv-start" type="time" value={a.start} onChange={(e) => parseTime(e.target.value) != null && set({ start: e.target.value })} />
          </div>
        )}
      </div>
      <div className="group">
        <span className="field-label">Varer</span>
        <BigStepper label="Varighet" value={a.hours} unit={a.hours === 1 ? "time" : "timer"} display={hoursText(a.hours)} min={1} max={8} step={0.5} onChange={(hours) => set({ hours })} />
        <p className="t-meta soft">
          {a.start}–{formatTime(end)}
        </p>
      </div>
    </>
  );
}

function MoodsControl({ a, set }) {
  const parts = moodTimes(a, formatTime, parseTime);
  const free = MOODS.filter((m) => !a.moods.includes(m.id));
  const bars = (mood) => {
    const [lo, hi] = moodRange(mood, 0);
    return Array.from({ length: 7 }, (_, i) => (mood.id === "winddown" ? 3 - Math.floor((i / 6) * 2.99) : Math.round((lo + hi) / 2)));
  };
  const move = (from, to) => {
    const next = [...a.moods];
    const [m] = next.splice(from, 1);
    next.splice(to, 0, m);
    set({ moods: next });
  };
  return (
    <>
      <div className="kv-moods kv-ctl-flush">
        <Reorder
          items={a.moods}
          label="Stemninger i rekkefølge"
          itemLabel={(id) => moodById(id).label}
          onMove={move}
          renderRow={(id, i, handle) => {
            const mood = moodById(id);
            return (
              <div className="kv-mood">
                {handle}
                <span className="kv-num" aria-hidden="true">{i + 1}</span>
                <span className="kv-stack">
                  <span className="t-name">{mood.label}</span>
                  <span className="t-meta soft">
                    {parts[i].from}–{parts[i].to}
                  </span>
                </span>
                <svg className="kv-curve" viewBox="0 0 56 28" aria-hidden="true">
                  {bars(mood).map((h, k) => (
                    <rect key={k} x={k * 8} y={28 - h * 5} width="6" height={h * 5} rx="1" />
                  ))}
                </svg>
                <IconButton icon="close" label={`Fjern ${mood.label}`} disabled={a.moods.length === 1} onClick={() => set({ moods: a.moods.filter((m) => m !== id) })} />
              </div>
            );
          }}
        />
      </div>
      {a.moods.length < MAX_MOODS && free.length > 0 && (
        <div className="group">
          <span className="field-label">Legg til</span>
          <div className="chip-wrap">
            {free.map((m) => (
              <Chip key={m.id} icon="plus" onClick={() => set({ moods: [...a.moods, m.id] })}>
                {m.label}
              </Chip>
            ))}
          </div>
        </div>
      )}
    </>
  );
}

function ArtistsControl({ a, set, facts }) {
  const [text, setText] = useState("");
  const add = (name) => {
    const clean = name.trim().slice(0, 100);
    if (!clean || a.artists.some((x) => x.toLowerCase() === clean.toLowerCase())) return setText("");
    set({ artists: [...a.artists, clean].slice(0, 20) });
    setText("");
  };
  const suggestions = facts.artists.filter((x) => !a.artists.some((n) => n.toLowerCase() === x.name.toLowerCase())).slice(0, 8);
  return (
    <>
      <form
        className="searchrow"
        onSubmit={(e) => {
          e.preventDefault();
          add(text);
        }}
      >
        <div className="field grow">
          <label htmlFor="kv-artist" className="sr-only">Artist</label>
          <input id="kv-artist" value={text} maxLength={100} placeholder="F.eks. Nick Drake" onChange={(e) => setText(e.target.value)} autoComplete="off" />
        </div>
        <button type="submit" className="btn btn-secondary" disabled={!text.trim()}>
          Legg til
        </button>
      </form>
      {a.artists.length > 0 && (
        <div className="chip-wrap">
          {a.artists.map((n) => (
            <Chip key={n} removable aria-label={`Fjern ${n}`} onClick={() => set({ artists: a.artists.filter((x) => x !== n) })}>
              {n}
            </Chip>
          ))}
        </div>
      )}
      {suggestions.length > 0 && (
        <div className="group">
          <span className="field-label">Fra samlingen</span>
          <div className="chip-wrap">
            {suggestions.map((x) => (
              <Chip key={x.name} icon="plus" onClick={() => add(x.name)}>
                {x.name}
              </Chip>
            ))}
          </div>
        </div>
      )}
    </>
  );
}

