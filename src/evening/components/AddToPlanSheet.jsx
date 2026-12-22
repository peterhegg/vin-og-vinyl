import { useMemo, useState } from "react";
import Chip from "../../shared/components/Chip.jsx";
import Icon from "../../shared/components/Icon.jsx";
import SearchField from "../../shared/components/SearchField.jsx";
import Sheet from "../../shared/components/Sheet.jsx";
import KeyRequiredNotice from "../../shared/components/KeyRequiredNotice.jsx";
import { isKeyRequired } from "../../shared/searchErrors.js";
import { foldText } from "../../shared/localMatch.js";
import { plural } from "../../shared/format.js";
import { RECORD_STATUS } from "../../vinyl/recordSchema.js";
import { WINE_LIST, WINE_LIST_LABEL, isInList } from "../../wine/wineSchema.js";
import { searchVinmonopolet } from "../aiClient.js";
import { wineTitle } from "../../wine/wineText.js";

const WINE_SOURCES = [WINE_LIST.CELLAR, WINE_LIST.MINE, WINE_LIST.WISH, "vinmonopolet"];
const RECORD_SOURCES = [RECORD_STATUS.OWNED, RECORD_STATUS.WISH];

/**
 * "Legg til vin" / "Legg til plate": a search over where the thing can come from.
 * `inPlan` is the set of ids already there. `onAdd(kind, thing)` puts it in; a
 * wine found at Vinmonopolet arrives as `{ fromVinmonopolet: true, name, … }` and
 * the screen saves it on the wish list first.
 */
export default function AddToPlanSheet({ kind, library, inPlan, online, onAdd, onClose }) {
  const isWine = kind === "wine";
  const [source, setSource] = useState(isWine ? WINE_LIST.CELLAR : RECORD_STATUS.OWNED);
  const [term, setTerm] = useState("");
  const [remote, setRemote] = useState({ hits: [], busy: false, error: "", refused: false, asked: "" });

  const rows = useMemo(() => {
    const q = term.trim();
    if (isWine) {
      if (source === "vinmonopolet") return [];
      return library.wines
        .filter((w) => isInList(w, source) && !inPlan.has(w.id))
        .filter((w) => !q || foldText([w.name, w.producer, w.vintage, w.type].join(" ")).includes(foldText(q)))
        .slice(0, 50);
    }
    return library.records
      .filter((r) => r.status === source && !inPlan.has(r.id))
      .filter((r) => !q || foldText([r.artist, r.title].join(" ")).includes(foldText(q)))
      .slice(0, 50);
  }, [isWine, source, term, library, inPlan]);

  const searchRemote = async (e) => {
    e?.preventDefault();
    const q = term.trim();
    if (!q || !online) return;
    setRemote({ hits: [], busy: true, error: "", asked: q });
    try {
      const hits = await searchVinmonopolet(q);
      setRemote({ hits: hits.filter((h) => h.vinmonopoletId), busy: false, error: "", asked: q });
    } catch (err) {
      if (isKeyRequired(err)) return setRemote({ hits: [], busy: false, error: "", refused: true, asked: q });
      setRemote({ hits: [], busy: false, error: "Fikk ikke søkt hos Vinmonopolet. Prøv igjen.", asked: q });
    }
  };

  const sources = isWine ? WINE_SOURCES : RECORD_SOURCES;
  const label = (s) => (s === "vinmonopolet" ? "Vinmonopolet" : s === RECORD_STATUS.OWNED ? "Samlingen" : s === RECORD_STATUS.WISH ? "Ønskelisten" : WINE_LIST_LABEL[s]);

  return (
    <Sheet title={isWine ? "Legg til vin" : "Legg til plate"} onClose={onClose}>
      <div className="sheet-body kv-sheet-tall" style={{ paddingBottom: 8 }}>
        <form onSubmit={searchRemote}>
          <SearchField value={term} onChange={setTerm} label={isWine ? "Søk etter vin" : "Søk etter plate"} placeholder={isWine ? "Navn, produsent, årgang" : "Artist eller tittel"} autoFocus />
        </form>
        <div className="chip-wrap" role="group" aria-label="Hvor fra">
          {sources.map((s) => (
            <Chip key={s} pressed={source === s} onClick={() => setSource(s)}>
              {label(s)}
            </Chip>
          ))}
        </div>
      </div>
      <div className="kv-sheet-list">
        {source !== "vinmonopolet" && rows.length === 0 && <p className="kv-note">Ingen treff her.</p>}
        {source !== "vinmonopolet" &&
          rows.map((x) => (
            <div key={x.id} className="kv-hit">
              {isWine ? (
                x.labelImageBase64 ? <span className="thumb thumb-wine" style={{ width: 40, height: 52 }}><img src={x.labelImageBase64} alt="" /></span> : <span className="thumb thumb-wine thumb-empty" style={{ width: 40, height: 52 }}><Icon name="bottle" /></span>
              ) : x.coverThumbBase64 ? (
                <span className="thumb thumb-rec" style={{ width: 48, height: 48 }}><img src={x.coverThumbBase64} alt="" /></span>
              ) : (
                <span className="thumb thumb-rec thumb-empty" style={{ width: 48, height: 48 }}><Icon name="vinyl" /></span>
              )}
              <span className="kv-stack">
                <span className="t-name">{isWine ? wineTitle(x) : x.title}</span>
                <span className="t-meta soft">
                  {isWine ? [x.type, x.quantity > 0 ? plural(x.quantity, "flaske", "flasker") : "ingen flasker"].filter(Boolean).join(" · ") : [x.artist, x.originalYear ?? x.releaseYear].filter(Boolean).join(" · ")}
                </span>
              </span>
              <button type="button" className="btn btn-primary" onClick={() => onAdd(kind, x)}>
                Legg til
              </button>
            </div>
          ))}
        {source === "vinmonopolet" && (
          <>
            {!online && <p className="kv-note">Krever nett.</p>}
            {online && !remote.asked && <p className="kv-note">Skriv et navn og trykk søk på tastaturet. Treff legges inn som «Må kjøpes», uten pris.</p>}
            {online && term.trim() && remote.asked !== term.trim() && (
              <div className="pad" style={{ paddingTop: 12 }}>
                <button type="button" className="btn btn-secondary btn-block" onClick={searchRemote}>
                  Søk hos Vinmonopolet
                </button>
              </div>
            )}
            {remote.busy && <p className="kv-note" role="status">Søker…</p>}
            {remote.refused && <div className="pad pad-top"><KeyRequiredNotice /></div>}
            {remote.error && <p className="kv-note error-text" role="alert">{remote.error}</p>}
            {!remote.busy && remote.asked && !remote.error && !remote.refused && remote.hits.length === 0 && <p className="kv-note">Ingen treff på «{remote.asked}».</p>}
            {remote.hits.map((h) => (
              <div key={h.vinmonopoletId} className="kv-hit">
                <span className="thumb thumb-wine thumb-empty" style={{ width: 40, height: 52 }}><Icon name="bottle" /></span>
                <span className="kv-stack">
                  <span className="t-name">{h.name}</span>
                  <span className="t-meta soft">Hos Vinmonopolet</span>
                </span>
                <button type="button" className="btn btn-primary" onClick={() => onAdd(kind, { fromVinmonopolet: true, name: h.name, vinmonopoletId: h.vinmonopoletId, vinmonopoletUrl: h.vinmonopoletUrl })}>
                  Legg til
                </button>
              </div>
            ))}
          </>
        )}
        <p className="kv-note" style={{ paddingBottom: 16 }}>
          {isWine ? "Legges inn som egen vin i rekkefølgen." : "Legges inn der det passer best. Du kan flytte plater etterpå."}
        </p>
      </div>
    </Sheet>
  );
}
