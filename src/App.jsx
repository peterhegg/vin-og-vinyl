import { useCallback, useEffect, useState } from "react";
import { useRegisterSW } from "virtual:pwa-register/react";
import { useWineDB } from "./wine/useWineDB.js";
import { requestPersistentStorage } from "./shared/backupStatus.js";
import BackupReminder from "./shared/components/BackupReminder.jsx";
import MovedNotice from "./shared/components/MovedNotice.jsx";
import BottomNav from "./shared/components/BottomNav.jsx";
import Icon from "./shared/components/Icon.jsx";
import MoreScreen from "./shared/components/MoreScreen.jsx";
import EveningScreen from "./evening/EveningScreen.jsx";
import { useEveningPhase } from "./evening/session.js";
import PairingLinkSheet from "./shared/components/PairingLinkSheet.jsx";
import { ConnectContext, wantConnection } from "./shared/connect.js";
import { ADD_MODE } from "./shared/preferences.js";
import StatsScreen from "./shared/components/StatsScreen.jsx";
import UpdatePrompt from "./shared/components/UpdatePrompt.jsx";
import { useRecordDB } from "./vinyl/useRecordDB.js";
import RecordStats from "./vinyl/components/RecordStats.jsx";
import WineStats from "./wine/components/WineStats.jsx";
import { useNav } from "./shared/useNav.js";
import { useOnlineStatus } from "./shared/useOnlineStatus.js";
import { useScrollMemory } from "./shared/useScrollMemory.js";
import WineScreen, { WINE_FILTER_DEFAULTS } from "./wine/WineScreen.jsx";
import VinylScreen, { RECORD_FILTER_DEFAULTS } from "./vinyl/VinylScreen.jsx";

/**
 * The service worker is only checked for a new version when the app loads, and
 * a PWA left open for days would never hear of one (Q2-12). Look again each
 * time the app comes back to the foreground, at most once an hour.
 */
const UPDATE_CHECK_MS = 60 * 60 * 1000;
function watchForUpdates(registration) {
  let last = Date.now();
  document.addEventListener("visibilitychange", () => {
    if (document.hidden || navigator.onLine === false || Date.now() - last < UPDATE_CHECK_MS) return;
    last = Date.now();
    registration.update().catch(() => {});
  });
}

// App shell (ADR-2). Four main screens share the bottom navigation: the two
// collections, "Kveld" (the evening planner) and "Mer". Detail, form and add screens
// take over the whole shell with their own top bar and action bar.
export default function App() {
  const wineDB = useWineDB();
  const recordDB = useRecordDB();
  const online = useOnlineStatus();
  const {
    nav,
    back,
    leaveAdd,
    leaveDetail,
    setCollection,
    setTab,
    openStats,
    switchStats,
    openAdd,
    rememberAdd,
    openDetail,
    openForm,
  } = useNav();
  // Registers the service worker; a new version waits for the user (Q1-11).
  const {
    needRefresh: [needRefresh, setNeedRefresh],
    updateServiceWorker,
  } = useRegisterSW({
    onRegisteredSW: (_url, registration) => registration && watchForUpdates(registration),
  });

  // Kept here, above the screens, so a filter or a search survives a visit to
  // a detail screen or another tab.
  const [wineFilters, setWineFilters] = useState(WINE_FILTER_DEFAULTS);
  const [recordFilters, setRecordFilters] = useState(RECORD_FILTER_DEFAULTS);

  // Installs that already hold data may never write again, so ask for persistent
  // storage as soon as there is something to protect, not only on the next save.
  const hasData = wineDB.wines.length + recordDB.records.length > 0;
  useEffect(() => {
    if (hasData) requestPersistentStorage();
  }, [hasData]);

  const inEntry = Boolean(nav.detailId || nav.form) || nav.tab === "add";
  const inStats = !inEntry && nav.tab === "stats";
  const eveningPhase = useEveningPhase();
  const inSubview = inEntry || inStats || (nav.tab === "evening" && eveningPhase !== "start");
  const inCollection = inEntry || nav.tab === "list";
  // Statistics keeps its place, so a visit to a wine listed there comes back to it.
  useScrollMemory(
    [
      inCollection || inStats ? nav.collection : "",
      nav.tab,
      nav.detailId ?? "",
      nav.form ? "form" : "",
      inStats ? nav.visit : "",
    ].join("|"),
    !inEntry
  );
  const statsDB = nav.collection === "vinyl" ? recordDB : wineDB;
  const statsItems = nav.collection === "vinyl" ? recordDB.records : wineDB.wines;

  // Pressing the tab you are on takes you to the top of it.
  const goCollection = (collection) => {
    if (nav.tab === "list" && nav.collection === collection) window.scrollTo({ top: 0 });
    else setCollection(collection);
  };
  const goTab = (tab) => {
    if (nav.tab === tab) window.scrollTo({ top: 0 });
    else setTab(tab);
  };

  // From "Telefonen er ikke koblet til", wherever it is shown.
  const openConnection = useCallback(() => {
    wantConnection();
    setTab("more");
  }, [setTab]);

  // Shown under the list's summary line, and only there: nothing unsaved can be
  // lost on a list (Q1-11).
  const notices = (
    <>
      <MovedNotice wines={wineDB.wines} records={recordDB.records} />
      {needRefresh && (
        <UpdatePrompt onUpdate={() => updateServiceWorker(true)} onLater={() => setNeedRefresh(false)} />
      )}
      <BackupReminder wines={wineDB.wines} records={recordDB.records} />
    </>
  );

  const screenProps = {
    nav,
    online,
    notices,
    onOpenDetail: openDetail,
    onOpenForm: openForm,
    onRememberAdd: rememberAdd,
    onLeaveAdd: leaveAdd,
    // The scan button in a list head opens "Legg til" with the camera, which already says
    // "Du har fra før" when the code is in the collection.
    onScan: () => openAdd(nav.collection, { mode: ADD_MODE.BARCODE }),
    onImport: () => setTab("more"),
    onStats: openStats,
    onBack: back,
    onLeaveDetail: leaveDetail,
  };

  return (
    <ConnectContext.Provider value={openConnection}>
      <div className="app" data-collection={inCollection || inStats ? nav.collection : "none"}>
        {!online && (
          <div className="banner" role="status">
            <Icon name="offline" />
            <span>Uten nett. Du kan bla og redigere, men ikke søke etter nye.</span>
          </div>
        )}

        {/* Always mounted, so the update line is announced when it appears (Q2-10). */}
        <p className="sr-only" role="status">
          {needRefresh && !inSubview && nav.tab === "list" ? "Ny versjon av appen er klar." : ""}
        </p>

        <main className="app-main">
          {inStats ? (
            <StatsScreen
              collection={nav.collection}
              onCollection={switchStats}
              onBack={back}
              loading={statsDB.loading}
              error={statsDB.error}
              empty={statsItems.length === 0}
              emptyText={
                nav.collection === "vinyl"
                  ? "Ingen plater å telle ennå. Legg til en plate, så vises tallene her."
                  : "Ingen viner å telle ennå. Legg til en vin, så vises tallene her."
              }
            >
              {nav.collection === "vinyl" ? (
                <RecordStats records={recordDB.records} />
              ) : (
                <WineStats wines={wineDB.wines} onOpen={(wine) => openDetail(wine.id)} />
              )}
            </StatsScreen>
          ) : !inCollection && nav.tab === "more" ? (
            <MoreScreen wineDB={wineDB} recordDB={recordDB} onStats={openStats} />
          ) : !inCollection ? (
            <EveningScreen
              wineDB={wineDB}
              recordDB={recordDB}
              online={online}
              onOpenWine={(id) => openDetail(id, "wine")}
              onOpenRecord={(id) => openDetail(id, "vinyl")}
            />
          ) : nav.collection === "vinyl" ? (
            <VinylScreen
              db={recordDB}
              filters={recordFilters}
              onFilters={setRecordFilters}
              onOpenAdd={() => openAdd("vinyl")}
              {...screenProps}
            />
          ) : (
            <WineScreen
              db={wineDB}
              filters={wineFilters}
              onFilters={setWineFilters}
              onOpenAdd={() => openAdd("wine")}
              {...screenProps}
            />
          )}
        </main>

        {!inSubview && <BottomNav nav={nav} onCollection={goCollection} onTab={goTab} onAdd={(c) => openAdd(c)} />}
        <PairingLinkSheet />
      </div>
    </ConnectContext.Provider>
  );
}
