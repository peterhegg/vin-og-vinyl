import { useEffect, useState } from "react";
import { useRegisterSW } from "virtual:pwa-register/react";
import { useWineDB } from "./wine/useWineDB.js";
import { requestPersistentStorage } from "./shared/backupStatus.js";
import BackupReminder from "./shared/components/BackupReminder.jsx";
import BottomNav from "./shared/components/BottomNav.jsx";
import Icon from "./shared/components/Icon.jsx";
import MoreScreen from "./shared/components/MoreScreen.jsx";
import SearchScreen from "./shared/components/SearchScreen.jsx";
import UpdatePrompt from "./shared/components/UpdatePrompt.jsx";
import { useRecordDB } from "./vinyl/useRecordDB.js";
import { useNav } from "./shared/useNav.js";
import { useOnlineStatus } from "./shared/useOnlineStatus.js";
import { useScrollMemory } from "./shared/useScrollMemory.js";
import WineScreen, { WINE_FILTER_DEFAULTS } from "./wine/WineScreen.jsx";
import VinylScreen, { RECORD_FILTER_DEFAULTS } from "./vinyl/VinylScreen.jsx";

// App shell (ADR-2). Four main screens share the bottom navigation: the two
// collections, search across both, and "Mer". Detail, form and add screens
// take over the whole shell with their own top bar and action bar.
export default function App() {
  const wineDB = useWineDB();
  const recordDB = useRecordDB();
  const online = useOnlineStatus();
  const { nav, back, leaveAdd, setCollection, setTab, openAdd, rememberAdd, openDetail, openForm } = useNav();
  // Registers the service worker; a new version waits for the user (Q1-11).
  const {
    needRefresh: [needRefresh, setNeedRefresh],
    updateServiceWorker,
  } = useRegisterSW();

  // Kept here, above the screens, so a filter or a search survives a visit to
  // a detail screen or another tab.
  const [wineFilters, setWineFilters] = useState(WINE_FILTER_DEFAULTS);
  const [recordFilters, setRecordFilters] = useState(RECORD_FILTER_DEFAULTS);
  const [query, setQuery] = useState({ term: "", ean: null });
  const [scanOnSearch, setScanOnSearch] = useState(false);

  // Installs that already hold data may never write again, so ask for persistent
  // storage as soon as there is something to protect, not only on the next save.
  const hasData = wineDB.wines.length + recordDB.records.length > 0;
  useEffect(() => {
    if (hasData) requestPersistentStorage();
  }, [hasData]);

  const inSubview = Boolean(nav.detailId || nav.form) || nav.tab === "add";
  const inCollection = inSubview || nav.tab === "list";
  useScrollMemory(
    [inCollection ? nav.collection : "", nav.tab, nav.detailId ?? "", nav.form ? "form" : ""].join("|"),
    !inSubview
  );

  // Pressing the tab you are on takes you to the top of it.
  const goCollection = (collection) => {
    if (nav.tab === "list" && nav.collection === collection) window.scrollTo({ top: 0 });
    else setCollection(collection);
  };
  const goTab = (tab) => {
    if (nav.tab === tab) window.scrollTo({ top: 0 });
    else setTab(tab);
  };

  // Shown under the list's summary line, and only there: nothing unsaved can be
  // lost on a list (Q1-11).
  const notices = (
    <>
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
    onScan: () => {
      setScanOnSearch(true);
      setTab("search");
    },
    onImport: () => setTab("more"),
    onBack: back,
  };

  return (
    <div className="app" data-collection={inCollection ? nav.collection : "none"}>
      {!online && (
        <div className="banner" role="status">
          <Icon name="offline" />
          <span>Uten nett. Du kan bla og redigere, men ikke søke etter nye.</span>
        </div>
      )}

      <main className="app-main">
        {!inCollection && nav.tab === "more" ? (
          <MoreScreen wineDB={wineDB} recordDB={recordDB} />
        ) : !inCollection ? (
          <SearchScreen
            wines={wineDB.wines}
            records={recordDB.records}
            ready={!wineDB.loading && !recordDB.loading}
            query={query}
            onQuery={setQuery}
            startScanning={scanOnSearch}
            onScanStarted={() => setScanOnSearch(false)}
            onOpenWine={(id) => openDetail(id, "wine")}
            onOpenRecord={(id) => openDetail(id, "vinyl")}
            onAdd={openAdd}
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
    </div>
  );
}
