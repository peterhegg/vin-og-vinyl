import { useCallback } from "react";
import ExportImport from "./ExportImport.jsx";
import StorageStatus from "./StorageStatus.jsx";
import DiscogsTokenSettings from "./DiscogsTokenSettings.jsx";

/**
 * "Mer": where the collection lives, the backup file (one for both wines and
 * records) and the Discogs token. The import writes straight to IndexedDB in
 * one transaction (ADR-6), so both hooks reload from the database afterwards
 * rather than patching state.
 */
export default function MoreScreen({ wineDB, recordDB }) {
  const reload = useCallback(
    () => Promise.all([wineDB.refresh(), recordDB.refresh()]),
    [wineDB.refresh, recordDB.refresh]
  );

  return (
    <div className="screen">
      <header className="head-row">
        <h1 className="t-screen">Mer</h1>
      </header>
      <ExportImport
        wines={wineDB.wines}
        records={recordDB.records}
        onImported={reload}
        status={<StorageStatus />}
      />
      <DiscogsTokenSettings />
    </div>
  );
}
