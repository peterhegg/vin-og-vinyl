import { useMemo, useState } from "react";
import Icon from "../../shared/components/Icon.jsx";
import IconButton from "../../shared/components/IconButton.jsx";
import StoreLinks from "../../shared/components/StoreLinks.jsx";
import { formatKr, plural } from "../../shared/format.js";
import { wineDot } from "../../wine/wineText.js";
import { moveRecord, recordIds, removeFromPlan, setBottles, setShowTimes } from "../edits.js";
import { durationText, formatTime, shoppingText } from "../plan.js";
import Reorder from "./Reorder.jsx";

const TABS = [
  ["timeline", "Tidslinje"],
  ["serving", "Servering"],
  ["music", "Musikk"],
  ["shop", "Handle"],
];

const clock = (min) => formatTime(min);

function WineThumb({ wine }) {
  return wine?.labelImageBase64 ? (
    <span className="thumb">
      <img src={wine.labelImageBase64} alt="" />
    </span>
  ) : (
    <span className="thumb thumb-empty">
      <Icon name="bottle" />
    </span>
  );
}

function RecordThumb({ record }) {
  return record?.coverThumbBase64 ? (
    <span className="thumb thumb-rec">
      <img src={record.coverThumbBase64} alt="" />
    </span>
  ) : (
    <span className="thumb thumb-rec thumb-empty">
      <Icon name="vinyl" />
    </span>
  );
}

/** The four tabs of a finished plan. Everything it needs comes in as props. */
export default function PlanView({
  plan, library, session, aiOn, online, aiLeft,
  onBack, onMenu, onTab, onOpenWine, onOpenRecord, onOpenAi, onAddKind, onEdits, onSaveSuggestion, onCheck, onEditing,
}) {
  const wineById = useMemo(() => new Map(library.wines.map((w) => [w.id, w])), [library.wines]);
  const recordById = useMemo(() => new Map(library.records.map((r) => [r.id, r])), [library.records]);
  const a = plan.answers;
  const hasWine = a.parts !== "vinyl";
  const hasVinyl = a.parts !== "wine";
  const tabs = TABS.filter(([id]) => id !== "music" || hasVinyl);
  const tab = tabs.some(([id]) => id === session.tab) ? session.tab : "timeline";
  const editing = session.editing && session.editing === (tab === "serving" ? "wine" : tab === "music" ? "record" : null) ? session.editing : null;

  const summary = [
    plural(a.guests, "person", "personer"),
    `${a.start}–${clock(plan.end)}`,
    hasWine ? plural(plan.totalBottles, "flaske", "flasker") : null,
    hasVinyl ? `${plan.sides.length} ${plan.sides.length === 1 ? "plateside" : "platesider"}` : null,
  ].filter(Boolean);

  const showAiCard = aiOn && !plan.ai;

  return (
    <div className="sub">
      <header className="topbar">
        <IconButton icon="back" label="Tilbake til Kveld" onClick={onBack} />
        <h1 className="topbar-title t-title">Kvelden</h1>
        <IconButton icon="kebab" label="Meny: endre svar, bytt forslag, start på nytt" aria-haspopup="dialog" onClick={onMenu} />
      </header>
      <p className="kv-sum">
        {summary.map((part, i) => (
          <span key={part}>
            {i > 0 && "· "}
            {part}
          </span>
        ))}
        {plan.ai && <strong>· Forbedret med AI</strong>}
      </p>
      <div className="seg kv-tabs" role="tablist" aria-label="Planen">
        {tabs.map(([id, label]) => (
          <button key={id} type="button" role="tab" aria-selected={tab === id} aria-pressed={tab === id} onClick={() => onTab(id)}>
            {label}
          </button>
        ))}
      </div>

      <div className="sub-body" role="tabpanel">
        {tab === "timeline" && (
          <Timeline plan={plan} session={session} showAiCard={showAiCard} online={online} aiLeft={aiLeft} aiKnown={aiOn} onOpenAi={onOpenAi} onEdits={onEdits} onOpenWine={onOpenWine} onOpenRecord={onOpenRecord} />
        )}
        {tab === "serving" && (
          <Serving plan={plan} wineById={wineById} session={session} editing={editing} online={online} aiOn={aiOn} onOpenWine={onOpenWine} onOpenAi={onOpenAi} onEdits={onEdits} onEditing={onEditing} onSaveSuggestion={onSaveSuggestion} />
        )}
        {tab === "music" && (
          <Music plan={plan} recordById={recordById} session={session} editing={editing} onOpenRecord={onOpenRecord} onEdits={onEdits} onEditing={onEditing} />
        )}
        {tab === "shop" && <Shopping plan={plan} session={session} onCheck={onCheck} />}
        {plan.notes.length > 0 && tab !== "shop" && (
          <div className="kv-note kv-notes">
            {plan.notes.map((n) => (
              <p key={n}>{n}</p>
            ))}
          </div>
        )}
      </div>

      {editing && (
        <div className="actionbar">
          <div className="actionbar-row">
            <button type="button" className="btn btn-secondary" style={{ flex: 1 }} onClick={() => onAddKind(editing)}>
              <Icon name="plus" small />
              {editing === "wine" ? "Legg til vin" : "Legg til plate"}
            </button>
            <button type="button" className="btn btn-primary" onClick={() => onEditing(null)}>
              Ferdig
            </button>
          </div>
        </div>
      )}
    </div>
  );
}

// ------------------------------------------------------------------ Timeline

function Mark({ item }) {
  if (item.kind === "side") return <span className="tl-mark is-vinyl"><Icon name="vinyl" /></span>;
  if (item.kind === "wine") {
    const dot = wineDot(item.dot);
    return <span className="tl-mark">{dot ? <span className={`dot dot-${dot}`} /> : <Icon name="wine" />}</span>;
  }
  return <span className="tl-mark"><Icon name={item.icon ?? "wine"} /></span>;
}

function TimelineRow({ item, times, onOpen, label }) {
  const body = (
    <>
      {times && <span className="tl-time">{clock(item.at)}</span>}
      <Mark item={item} />
      <span className="tl-text">
        <span className="t-body">{label ?? item.text}</span>
        {item.meta && <span className="t-meta soft">{item.meta}</span>}
      </span>
    </>
  );
  const cls = `tl-row${item.kind === "prep" ? " is-prep" : ""}`;
  return onOpen ? (
    <button type="button" className={cls} onClick={onOpen}>
      {body}
    </button>
  ) : (
    <div className={cls}>{body}</div>
  );
}

/** The rows for "Klokkeslett" off: same order, whole records, preparations as "before". */
function untimedGroups(plan) {
  const groups = [{ title: "Før gjestene kommer", rows: [] }];
  let wines = 0;
  const seen = new Set();
  const multi = plan.segments.length > 1;
  for (const item of plan.timeline) {
    if (item.kind === "mood") {
      groups.push({ title: item.text, rows: [] });
      continue;
    }
    if (item.at >= plan.start && groups.length === 1) groups.push({ title: multi ? "" : "Kvelden", rows: [] });
    const g = groups.at(-1);
    if (item.kind === "prep") {
      g.rows.push({ ...item, meta: item.lead ? `${durationText(item.lead)} før ${item.leadTo}` : item.meta });
    } else if (item.kind === "wine") {
      g.rows.push({ ...item, meta: wines++ === 0 ? "Først" : "Så" });
    } else if (item.kind === "side") {
      if (seen.has(item.refId)) continue;
      seen.add(item.refId);
      const r = plan.records.find((x) => x.id === item.refId);
      const letters = r.sides.map((x) => x.side).filter(Boolean);
      g.rows.push({ ...item, text: r.title, meta: `${letters.length ? `Side ${letters.join(" og ")}` : "Hele plata"}${r.mustBuy ? " · må kjøpes" : ""}` });
    }
  }
  return groups.filter((g) => g.rows.length);
}

function Timeline({ plan, session, showAiCard, online, aiLeft, aiKnown, onOpenAi, onEdits, onOpenWine, onOpenRecord }) {
  const times = plan.showTimes;
  const open = (item) => (item.kind === "wine" && item.refId ? () => onOpenWine(item.refId) : item.kind === "side" ? () => onOpenRecord(item.refId) : null);
  const before = plan.timeline.filter((t) => t.at < plan.start && t.kind === "prep");
  const during = plan.timeline.filter((t) => !(t.at < plan.start && t.kind === "prep"));
  return (
    <>
      {showAiCard && (
        <div className={`kv-card${online ? "" : " is-off"}`}>
          <Icon name="sparkle" />
          <div className="stack-xs">
            <span className="t-label">Forbedre med AI</span>
            <span className="t-meta soft">{online ? "Bedre valg og begrunnelser, og forslag til vin å kjøpe." : "Krever nett. Gratisplanen virker uten."}</span>
          </div>
          <div className="kv-card-actions">
            {online && (
              <button type="button" className="btn-text" onClick={onOpenAi} aria-haspopup="dialog">
                Forbedre
              </button>
            )}
          </div>
        </div>
      )}
      <button type="button" role="switch" aria-checked={times} className="kv-times" onClick={() => onEdits(setShowTimes(session.edits, !times))}>
        <span className="t-label">Klokkeslett</span>
        <span className={`kv-sw${times ? "" : " is-off"}`} aria-hidden="true" />
      </button>
      {times ? (
        <>
          {before.length > 0 && (
            <>
              <div className="kv-head">Før gjestene kommer</div>
              <div className="tl">
                {before.map((item, i) => (
                  <TimelineRow key={`b${i}`} item={item} times />
                ))}
              </div>
            </>
          )}
          <div className="kv-head">Kvelden</div>
          <div className="tl">
            {during.map((item, i) =>
              item.kind === "mood" ? (
                <div key={`m${i}`} className="tl-mood">
                  <span>{clock(item.at)}</span>
                  <span>{item.text}</span>
                </div>
              ) : (
                <TimelineRow key={`d${i}`} item={item} times onOpen={open(item)} />
              )
            )}
          </div>
        </>
      ) : (
        untimedGroups(plan).map((g, gi) => (
          <div key={gi}>
            {g.title && <div className="kv-head">{g.title}</div>}
            <div className="tl tl-notimes">
              {g.rows.map((item, i) => (
                <TimelineRow key={i} item={item} times={false} onOpen={open(item)} />
              ))}
            </div>
          </div>
        ))
      )}
      {plan.timeline.length === 0 && <p className="kv-note">Ingenting å sette opp. Gå tilbake og velg vin eller plater.</p>}
    </>
  );
}

// ------------------------------------------------------------------ Serving

function Serving({ plan, wineById, session, editing, online, aiOn, onOpenWine, onOpenAi, onEdits, onEditing, onSaveSuggestion }) {
  const hasWine = plan.answers.parts !== "vinyl";
  const edits = session.edits;
  return (
    <>
      {hasWine && (
        <>
          <div className="kv-head">
            <span>Vin i rekkefølge</span>
            {!editing && plan.wines.length > 0 && (
              <button type="button" className="btn-text" onClick={() => onEditing("wine")}>
                Endre
              </button>
            )}
          </div>
          {plan.wines.length === 0 && <p className="kv-note">Ingen vin i planen ennå. «Endre» lar deg legge til.</p>}
          {plan.wines.map((w) => {
            const wine = w.wineId ? wineById.get(w.wineId) : null;
            const dot = wineDot(w.type);
            const timeText = plan.showTimes ? `${clock(w.servedAt)} · ` : "";
            const from = w.from === "cellar" ? `Fra kjelleren · ${plural(w.bottles, "flaske", "flasker")}` : `${plural(w.bottles, "flaske", "flasker")}${w.priceNOK != null ? ` · ${formatKr(w.priceNOK)}` : ""}`;
            const max = w.from === "cellar" && wine ? wine.quantity : 20;
            return (
              <div key={w.key} className="kv-wine">
                <span className="kv-num" aria-hidden="true">{w.order}</span>
                <WineThumb wine={wine} />
                <div className="kv-wine-text" style={{ width: "100%" }}>
                  {wine ? (
                    <button type="button" className="kv-open" onClick={() => onOpenWine(w.wineId)}>
                      <span className="t-name">{w.name}</span>
                    </button>
                  ) : (
                    <span className="t-name">{w.name}</span>
                  )}
                  <span className="row-meta">
                    {dot && <span className={`dot dot-${dot}`} />}
                    <span>
                      {timeText}
                      {w.kind === "placeholder" ? `${plural(w.bottles, "flaske", "flasker")}` : from}
                    </span>
                    {w.mustBuy && <span className="badge kv-buy">Må kjøpes</span>}
                    {w.pinned && <span className="badge">Lagt til</span>}
                  </span>
                  {w.serving && (
                    <span className="kv-serve">
                      <span><Icon name="thermo" />{w.serving.tempText}</span>
                      <span><Icon name="timer" />{w.serving.airText}</span>
                      <span><Icon name="wine" />{w.serving.glass}</span>
                    </span>
                  )}
                  {w.why && (
                    <span className="kv-why">
                      {w.aiWhy && <Icon name="sparkle" />}
                      <span>{w.why}</span>
                    </span>
                  )}
                  {w.kind === "suggestion" && (
                    <span className="kv-found-actions">
                      <span className="badge kv-ok">Funnet hos Vinmonopolet</span>
                      {w.url && (
                        <a className="link t-meta" href={w.url} target="_blank" rel="noopener noreferrer">
                          Se pris hos Vinmonopolet
                        </a>
                      )}
                      <button type="button" className="btn btn-secondary" disabled={Boolean(session.saved[w.key])} onClick={() => onSaveSuggestion(w)}>
                        {session.saved[w.key] ? "På ønskelisten" : "Til ønskelisten"}
                      </button>
                    </span>
                  )}
                  {w.kind === "placeholder" && (
                    <span className="kv-found-actions">
                      <span className="t-meta soft">Ikke valgt ennå.</span>
                      <button type="button" className="btn btn-secondary" disabled={!online || !aiOn} onClick={onOpenAi}>
                        <Icon name="sparkle" small />
                        Finn med AI
                      </button>
                    </span>
                  )}
                  {editing === "wine" && (
                    <span className="kv-wine-edit">
                      {w.wineId && (
                        <span className="kv-mini" role="group" aria-label={`Flasker av ${w.name}`}>
                          <IconButton icon="minus" label="Én færre" disabled={w.bottles <= 1} onClick={() => onEdits(setBottles(edits, w.wineId, w.bottles - 1))} />
                          <span className="kv-mini-val" aria-live="polite">{w.bottles}</span>
                          <IconButton icon="plus" label="Én til" disabled={w.bottles >= max} onClick={() => onEdits(setBottles(edits, w.wineId, w.bottles + 1))} />
                        </span>
                      )}
                      {w.wineId && <IconButton icon="close" label={`Fjern ${w.name}`} onClick={() => onEdits(removeFromPlan(edits, "wine", w.wineId), `Fjernet ${w.name}`)} />}
                    </span>
                  )}
                </div>
              </div>
            );
          })}
        </>
      )}
      <div className="kv-head">
        <span>Snacks til {plan.answers.guests}</span>
      </div>
      {plan.snacks.map((s) => (
        <div key={s.name} className="kv-snack">
          <span className="stack-xs">
            <span className="t-body">{s.name}{s.amount ? `, ${s.amount}` : ""}</span>
            {s.detail && <span className="t-meta soft">{s.detail}</span>}
          </span>
          {s.forName && <span className="t-meta soft">til {s.forName}</span>}
        </div>
      ))}
      {plan.answers.foodText && (
        <p className="kv-note">Dere spiser også: {plan.answers.foodText}</p>
      )}
    </>
  );
}

// ------------------------------------------------------------------ Music

function Music({ plan, recordById, session, editing, onOpenRecord, onEdits, onEditing }) {
  const edits = session.edits;
  const ids = recordIds(plan);
  const byId = new Map([...plan.records.map((r) => [r.id, r]), ...plan.overflow.map((r) => [r.id, r])]);
  return (
    <>
      <div className="kv-head">
        <span>{`${plural(plan.records.length, "plate", "plater")} · ${plural(plan.sides.length, "side", "sider")}`}</span>
        {!editing && ids.length > 0 && (
          <button type="button" className="btn-text" onClick={() => onEditing("record")}>
            Endre
          </button>
        )}
      </div>
      {ids.length === 0 && <p className="kv-note">Ingen plater i planen. «Endre» lar deg legge til.</p>}
      {editing ? (
        <Reorder
          items={ids}
          label="Plater i rekkefølge"
          itemLabel={(id) => byId.get(id)?.title ?? "plate"}
          onMove={(from, to) => onEdits(moveRecord(edits, plan, from, to))}
          renderRow={(id, i, handle) => {
            const r = byId.get(id);
            const out = plan.overflow.some((x) => x.id === id);
            return (
              <div className="kv-rec kv-edit">
                {handle}
                <RecordThumb record={recordById.get(id)} />
                <span className="kv-rec-text">
                  <span className="kv-rec-title"><span className="t-name">{r.title}</span></span>
                  <span className="t-meta soft">
                    {out ? "Passer ikke inn" : plan.showTimes ? `${clock(r.startsAt)} · ` : ""}
                    {r.artist}
                  </span>
                </span>
                <IconButton icon="close" label={`Fjern ${r.title}`} onClick={() => onEdits(removeFromPlan(edits, "record", id), `Fjernet ${r.title}`)} />
              </div>
            );
          }}
        />
      ) : (
        plan.records.map((r) => (
          <div key={r.id} className="kv-rec">
            <RecordThumb record={recordById.get(r.id)} />
            <span className="kv-rec-text">
              <button type="button" className="kv-open" onClick={() => onOpenRecord(r.id)}>
                <span className="kv-rec-title">
                  <span className="t-name">{r.title}</span>
                  {r.mustBuy && <span className="badge kv-buy">Må kjøpes</span>}
                  {r.pinned && !r.mustBuy && <span className="badge">Lagt til</span>}
                </span>
                <span className="t-meta soft">{[r.artist, r.year].filter(Boolean).join(" · ")}</span>
              </button>
              {r.why && (
                <span className="kv-why">
                  <Icon name="sparkle" />
                  <span>{r.why}</span>
                </span>
              )}
              <span className="kv-sides">
                {r.sides.map((s, i) => (
                  <span key={i} className="kv-side">
                    {s.side && <b>{s.side}</b>}
                    {plan.showTimes ? `${clock(s.startsAt)} · ` : ""}
                    {s.estimated ? "ca. " : ""}
                    {s.minutes} min
                  </span>
                ))}
              </span>
            </span>
          </div>
        ))
      )}
      {plan.overflow.length > 0 && !editing && (
        <>
          <div className="kv-head"><span>Passer ikke inn</span></div>
          {plan.overflow.map((r) => (
            <div key={r.id} className="kv-snack">
              <span className="t-body">{r.title}</span>
              <span className="t-meta soft">{r.artist}</span>
            </div>
          ))}
        </>
      )}
    </>
  );
}

// ------------------------------------------------------------------ Shopping

function ShopRow({ id, text, meta, done, onCheck }) {
  return (
    <button type="button" role="checkbox" aria-checked={done} className={`kv-item${done ? " is-done" : ""}`} onClick={() => onCheck(id)}>
      <span className={`kv-box${done ? " is-on" : ""}`} aria-hidden="true">{done && <Icon name="check" />}</span>
      <span className="kv-item-text">
        <span className="t-body">{text}</span>
        {meta && <span className="t-meta soft">{meta}</span>}
      </span>
      <span />
    </button>
  );
}

function Shopping({ plan, session, onCheck }) {
  const { vinmonopolet, records, groceries, foodText, totalNOK, totalAtLeast } = plan.shopping;
  const [shared, setShared] = useState("");
  const done = (key) => Boolean(session.checked[key]);

  const share = async () => {
    const text = shoppingText(plan);
    try {
      if (navigator.share) {
        await navigator.share({ title: "Handleliste", text });
        return;
      }
    } catch (e) {
      if (e?.name === "AbortError") return;
    }
    try {
      await navigator.clipboard.writeText(text);
      setShared("Kopiert.");
    } catch {
      setShared("Kunne ikke dele eller kopiere listen.");
    }
  };

  const Row = (props) => <ShopRow {...props} done={done(props.id)} onCheck={onCheck} />;
  const empty = !vinmonopolet.length && !records.length && !groceries.length && !foodText;

  return (
    <>
      {empty && <p className="kv-note">Ingenting å handle.</p>}
      {vinmonopolet.length > 0 && (
        <>
          <div className="kv-head">
            <span>Vinmonopolet</span>
            {totalNOK > 0 && <span className="t-meta">{totalAtLeast ? "minst " : ""}{formatKr(totalNOK)}</span>}
          </div>
          {vinmonopolet.map((w) => (
            <div key={w.key} className="kv-item-wrap" style={{ display: "grid", gridTemplateColumns: "minmax(0,1fr) auto" }}>
              <Row
                id={`w:${w.key}`}
                text={w.name}
                meta={`${plural(w.bottles, "flaske", "flasker")}${w.priceNOK != null ? ` · ${formatKr(w.priceNOK)} da du la den inn` : w.kind === "suggestion" ? " · Se pris hos Vinmonopolet" : " · Pris ukjent"}`}
              />
              {w.url ? (
                <a className="kv-item-link" href={w.url} target="_blank" rel="noopener noreferrer" aria-label={`Åpne ${w.name} hos Vinmonopolet`}>
                  <Icon name="external" />
                </a>
              ) : (
                <span />
              )}
            </div>
          ))}
        </>
      )}
      {records.length > 0 && (
        <>
          <div className="kv-head"><span>Plater</span></div>
          {records.map((r) => (
            <div key={r.recordId} className="kv-item-wrap">
              <Row id={`r:${r.recordId}`} text={r.title} meta={`${r.artist} · ${r.links?.byBarcode ? "søker på strekkoden" : "søker på navn"}`} />
              <div className="kv-shops">
                <a className="btn btn-secondary" href={r.links.platekompaniet} target="_blank" rel="noopener noreferrer">Platekompaniet</a>
                <a className="btn btn-secondary" href={r.links.bigDipper} target="_blank" rel="noopener noreferrer">Big Dipper</a>
              </div>
            </div>
          ))}
        </>
      )}
      {(groceries.length > 0 || foodText) && (
        <>
          <div className="kv-head"><span>Mat og tilbehør</span></div>
          {foodText && <Row id="food-text" text={foodText} meta="Fra svaret ditt" />}
          {groceries.map((g) => (
            <Row key={g.name} id={`g:${g.name}`} text={g.name} meta={[g.amount, g.detail].filter(Boolean).join(" · ")} />
          ))}
        </>
      )}
      {!empty && (
        <div className="pad" style={{ paddingTop: 16 }}>
          <button type="button" className="btn btn-secondary btn-block" onClick={share}>
            <Icon name="share" small />
            Del liste
          </button>
          {shared && <p className="t-meta soft" role="status" style={{ marginTop: 8 }}>{shared}</p>}
        </div>
      )}
    </>
  );
}

