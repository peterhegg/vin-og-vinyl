import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import "./evening.css";
import Icon from "../shared/components/Icon.jsx";
import IconButton from "../shared/components/IconButton.jsx";
import Sheet from "../shared/components/Sheet.jsx";
import { plural } from "../shared/format.js";
import { onBackPress } from "../shared/useNav.js";
import { useFocusOnMount } from "../shared/useFocusOnMount.js";
import { wineForHit } from "../shared/localMatch.js";
import KeyRequiredNotice from "../shared/components/KeyRequiredNotice.jsx";
import { isKeyRequired } from "../shared/searchErrors.js";
import { proxyConfigured, proxyJson } from "../shared/proxyClient.js";
import { WINE_STATUS } from "../wine/wineSchema.js";
import { wineTitle } from "../wine/wineText.js";
import { buildAiRequest } from "./aiRequest.js";
import { improveWithAi } from "./aiClient.js";
import { addToPlan, describePlacement, describeWinePlacement, emptyEdits } from "./edits.js";
import { libraryFacts } from "./library.js";
import { buildEveningPlan, formatTime, resolveAnswers } from "./plan.js";
import { readAiKnown, rememberAi, resetEvening, updateEvening, useEvening } from "./session.js";
import { stepCounter, wizardSteps } from "./wizard.js";
import AddToPlanSheet from "./components/AddToPlanSheet.jsx";
import AiSheet from "./components/AiSheet.jsx";
import { OptionRow } from "./components/Controls.jsx";
import PlanView from "./components/PlanView.jsx";
import Snackbar from "./components/Snackbar.jsx";
import StepControl, { questionOf } from "./components/Wizard.jsx";

/** Android's back gesture runs `fn` while `active`, before the screen is left. */
function useBack(active, fn) {
  const ref = useRef(fn);
  ref.current = fn;
  useEffect(() => (active ? onBackPress(() => ref.current()) : undefined), [active]);
}

/** The question of a wizard step. Keyed by step, so focus moves to it and a screen reader reads the new question. */
function Question({ text }) {
  const ref = useFocusOnMount();
  return (
    <h1 ref={ref} tabIndex={-1}>
      {text}
    </h1>
  );
}

const PARTS = [
  { id: "both", title: "Vin og vinyl", icons: ["wine", "vinyl"] },
  { id: "wine", title: "Bare vin", icons: ["wine"] },
  { id: "vinyl", title: "Bare vinyl", icons: ["vinyl"] },
];

/**
 * "Kveld": plan an evening with wine and records from the library. The first
 * question sits here on the tab; the wizard and the plan take over the screen.
 * Nothing is saved: the plan lives in `session.js` until the app is closed.
 */
export default function EveningScreen({ wineDB, recordDB, online, onOpenWine, onOpenRecord }) {
  const session = useEvening();
  const library = useMemo(() => ({ wines: wineDB.wines, records: recordDB.records }), [wineDB.wines, recordDB.records]);
  const answers = resolveAnswers(session.answers);
  const facts = useMemo(() => libraryFacts(library, answers), [library, answers.wishlistRecords]); // eslint-disable-line react-hooks/exhaustive-deps
  const year = new Date().getFullYear();

  const [features, setFeatures] = useState(null);
  const [sheet, setSheet] = useState(null); // "menu" | "ai" | "add-wine" | "add-record"
  const [snack, setSnack] = useState(null);
  const [refused, setRefused] = useState(false); // the Worker does not know this phone
  const adding = useRef(new Set()); // Vinmonopolet wines being saved: a second tap must not save a second copy
  const aiKnown = features ? features.eveningAi === true : readAiKnown();

  const loadFeatures = useCallback(() => {
    if (!proxyConfigured() || navigator.onLine === false) return;
    proxyJson("features")
      .then((f) => {
        setFeatures(f);
        rememberAi(f?.eveningAi === true);
        setRefused(false);
      })
      .catch((e) => setRefused(isKeyRequired(e)));
  }, []);
  useEffect(() => {
    loadFeatures();
  }, [loadFeatures]);

  const plan = useMemo(
    () =>
      session.phase === "plan"
        ? buildEveningPlan(session.answers, library, { seed: session.seed, picks: session.picks, edits: session.edits, year })
        : null,
    [session.phase, session.answers, session.seed, session.picks, session.edits, library, year]
  );

  const steps = wizardSteps(session.answers);
  useEffect(() => {
    window.scrollTo({ top: 0 });
  }, [session.phase, session.step]);

  // Back: one step in the wizard, out of edit mode in the plan. Sheets close first (they register themselves).
  useBack(session.phase === "wizard" && session.step > 0, () => updateEvening((s) => ({ step: s.step - 1 })));
  useBack(session.phase === "plan" && Boolean(session.editing), () => updateEvening({ editing: null }));

  const set = (patch) => updateEvening((s) => ({ answers: { ...s.answers, ...patch } }));

  const makePlan = () =>
    updateEvening((s) => ({ phase: "plan", picks: null, tab: "timeline", editing: null, seed: s.seed, checked: {} }));

  const next = () => {
    if (session.step >= steps.length - 1) makePlan();
    else updateEvening((s) => ({ step: s.step + 1 }));
  };

  // ---------------------------------------------------------------- start

  if (session.phase === "start") {
    const hasWine = library.wines.length > 0;
    const hasRecords = library.records.length > 0;
    const sub = {
      both: `${plural(facts.cellarBottles, "flaske", "flasker")} i kjelleren · ${plural(facts.ownedRecords, "plate", "plater")}`,
      wine: "Vinkjelleren, Dine viner og ønskelisten",
      vinyl: hasRecords ? "Samlingen og ønskelisten" : "Ingen plater ennå",
    };
    const disabled = { both: !hasWine && !hasRecords, wine: !hasWine, vinyl: !hasRecords };
    const loading = wineDB.loading || recordDB.loading;
    return (
      <div className="screen">
        <header className="head-row">
          <h1 className="t-screen">Planlegg kvelden</h1>
        </header>
        <p className="pad t-body soft" style={{ paddingBottom: 16 }}>
          Hva skal kvelden ha? Svar på noen spørsmål, eller hopp over dem.
        </p>
        <div className="kv-opts" role="radiogroup" aria-label="Hva skal kvelden ha?">
          {PARTS.map((p) => (
            <OptionRow
              key={p.id}
              icons={p.icons}
              title={p.title}
              sub={disabled[p.id] && p.id === "wine" ? "Ingen viner ennå" : sub[p.id]}
              checked={answers.parts === p.id}
              disabled={disabled[p.id]}
              onSelect={() => set({ parts: p.id })}
            />
          ))}
        </div>
        <div className="sec">
          <div className="status-line t-meta soft">
            <Icon name="offline" small />
            <span>Virker uten nett. Planen lagres ikke, men står til du lukker appen.</span>
          </div>
        </div>
        <div className="pad" style={{ paddingTop: 8 }}>
          <button
            type="button"
            className="btn btn-primary btn-block"
            disabled={loading || (disabled[answers.parts] && !(hasWine || hasRecords))}
            onClick={() => updateEvening({ phase: "wizard", step: 0 })}
          >
            Start
          </button>
        </div>
        {refused && online && (
          <div className="pad pad-top">
            <KeyRequiredNotice />
          </div>
        )}
      </div>
    );
  }

  // ---------------------------------------------------------------- wizard

  if (session.phase === "wizard") {
    const step = steps[Math.min(session.step, steps.length - 1)];
    const { current, total, last } = stepCounter(session.answers, Math.min(session.step, steps.length - 1));
    const [question, sub] = questionOf(step);
    const goBack = () => (session.step > 0 ? updateEvening((s) => ({ step: s.step - 1 })) : updateEvening({ phase: "start" }));
    return (
      <div className="sub">
        <div className="kv-top">
          <header className="topbar">
            <IconButton icon="back" label="Tilbake" onClick={goBack} />
            <span className="kv-step t-meta" aria-live="polite">
              {current} av {total}
            </span>
            <button type="button" className="btn-text" style={{ padding: "0 12px" }} onClick={next}>
              Hopp over
            </button>
          </header>
          <div className="kv-progress" aria-hidden="true">
            <i style={{ width: `${Math.round((current / total) * 100)}%` }} />
          </div>
        </div>
        <div className="sub-body">
          <div className="kv-q">
            <Question key={step} text={question} />
            {sub && <p className="t-body soft">{sub}</p>}
          </div>
          <div className={`kv-ctl${step === "price" ? " kv-ctl-flush" : ""}`}>
            <StepControl step={step} a={answers} set={set} facts={facts} aiOn={aiKnown} online={online} />
          </div>
        </div>
        <div className="actionbar">
          <button type="button" className="btn btn-primary" onClick={next}>
            {last ? "Lag planen" : "Neste"}
          </button>
        </div>
      </div>
    );
  }

  // ---------------------------------------------------------------- plan

  const showSnack = (text, undo) => setSnack({ text, undo, id: Date.now() });

  const changeEdits = (edits, message) => {
    const before = session.edits;
    updateEvening({ edits });
    if (message) showSnack(message, () => updateEvening({ edits: before }));
  };

  const addThing = async (kind, thing) => {
    const before = session.edits;
    let id = thing.id;
    let lib = library;
    try {
      if (thing.fromVinmonopolet) {
        // Already in the library (also as a wish): use that one instead of a second copy.
        const have = wineForHit(library.wines, { vinmonopoletId: thing.vinmonopoletId });
        if (have) id = have.id;
        else {
          const key = `vm:${thing.vinmonopoletId ?? thing.name}`;
          if (adding.current.has(key)) return;
          adding.current.add(key);
          try {
            const saved = await wineDB.addWine({
              status: WINE_STATUS.WISH,
              name: thing.name,
              vinmonopoletId: thing.vinmonopoletId,
              vinmonopoletUrl: thing.vinmonopoletUrl,
            });
            id = saved.id;
            lib = { ...library, wines: [...library.wines, saved] };
          } finally {
            adding.current.delete(key);
          }
        }
      }
    } catch {
      return showSnack("Klarte ikke å lagre vinen. Prøv igjen.");
    }
    const edits = addToPlan(before, kind, id);
    const after = buildEveningPlan(session.answers, lib, { seed: session.seed, picks: session.picks, edits, year });
    let text;
    if (kind === "record") {
      const spot = describePlacement(after, id);
      const title = lib.records.find((r) => r.id === id)?.title ?? "Plata";
      text = spot?.overflow
        ? `${title} passer ikke inn i kvelden. Se under «Passer ikke inn».`
        : `${title} lagt inn${after.showTimes ? ` kl. ${formatTime(spot.at)}` : ""}${spot.after ? `, etter ${spot.after}` : ", først"}`;
    } else {
      const spot = describeWinePlacement(after, id);
      const name = wineTitle(lib.wines.find((w) => w.id === id) ?? { name: "Vinen" });
      text = `${name} lagt inn som nr. ${spot?.number ?? "?"}${spot?.before ? `, før ${spot.before}` : ""}`;
    }
    updateEvening({ edits, tab: kind === "record" ? "music" : "serving" });
    setSheet(null);
    showSnack(text, () => updateEvening({ edits: before }));
  };

  const saveSuggestion = async (slot) => {
    const key = `vm:${slot.productId ?? slot.name}`;
    if (adding.current.has(key)) return;
    const markSaved = () => updateEvening((s) => ({ saved: { ...s.saved, [slot.key]: true } }));
    if (slot.productId && wineForHit(library.wines, { vinmonopoletId: slot.productId })) {
      markSaved();
      return showSnack(`${slot.name} finnes allerede i biblioteket ditt.`);
    }
    adding.current.add(key);
    try {
      await wineDB.addWine({ status: WINE_STATUS.WISH, name: slot.name, vinmonopoletId: slot.productId, vinmonopoletUrl: slot.url });
      markSaved();
      showSnack(`${slot.name} er på ønskelisten.`);
    } catch {
      showSnack("Klarte ikke å lagre vinen. Prøv igjen.");
    } finally {
      adding.current.delete(key);
    }
  };

  const runAi = async (signal) => {
    const picks = await improveWithAi({ answers: session.answers, library, plan, edits: session.edits, year, signal });
    if (!picks) return false;
    updateEvening({ picks });
    loadFeatures();
    return true;
  };

  const inPlan = new Set([...plan.wines.map((w) => w.wineId).filter(Boolean), ...plan.records.map((r) => r.id), ...plan.overflow.map((r) => r.id)]);

  const menuRow = (icon, text, onClick) => (
    <li>
      <button type="button" className="menu-row" onClick={onClick}>
        <Icon name={icon} />
        <span className="menu-text">{text}</span>
      </button>
    </li>
  );

  return (
    <>
      <PlanView
        plan={plan}
        library={library}
        session={session}
        aiOn={aiKnown === true}
        online={online}
        aiLeft={features?.eveningLeft ?? null}
        onBack={() => updateEvening({ phase: "start", editing: null })}
        onMenu={() => setSheet("menu")}
        onTab={(tab) => updateEvening({ tab, editing: null })}
        onOpenWine={onOpenWine}
        onOpenRecord={onOpenRecord}
        onOpenAi={() => setSheet("ai")}
        onAddKind={(kind) => setSheet(`add-${kind}`)}
        onEdits={changeEdits}
        onSaveSuggestion={saveSuggestion}
        onCheck={(id) => updateEvening((s) => ({ checked: { ...s.checked, [id]: !s.checked[id] } }))}
        onEditing={(editing) => updateEvening({ editing })}
      />

      {snack && <Snackbar key={snack.id} text={snack.text} onUndo={snack.undo && (() => (snack.undo(), setSnack(null)))} onDone={() => setSnack(null)} />}

      {sheet === "menu" && (
        <Sheet title="Kvelden" onClose={() => setSheet(null)}>
          <div className="sheet-body sheet-body-flush">
            <ul className="menu">
              {menuRow("edit", "Endre svar", () => (setSheet(null), updateEvening({ phase: "wizard", step: 0, picks: null })))}
              {menuRow("refresh", "Bytt forslag", () => (setSheet(null), updateEvening((s) => ({ seed: s.seed + 1, picks: null, editing: null }))))}
              {session.picks && menuRow("back", "Tilbake til gratis plan", () => (setSheet(null), updateEvening({ picks: null })))}
              {menuRow("trash", "Start på nytt", () => (setSheet(null), resetEvening()))}
            </ul>
          </div>
        </Sheet>
      )}

      {sheet === "ai" && (
        <AiSheet
          counts={buildAiRequest(session.answers, library, plan, session.edits, { year }).counts}
          left={features?.eveningLeft ?? null}
          daily={features?.eveningDaily ?? null}
          online={online}
          onClose={() => setSheet(null)}
          run={runAi}
        />
      )}

      {(sheet === "add-wine" || sheet === "add-record") && (
        <AddToPlanSheet
          kind={sheet === "add-wine" ? "wine" : "record"}
          library={library}
          inPlan={inPlan}
          online={online}
          onAdd={addThing}
          onClose={() => setSheet(null)}
        />
      )}
    </>
  );
}

