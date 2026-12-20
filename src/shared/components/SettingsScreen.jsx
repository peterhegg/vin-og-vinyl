import { useCallback } from "react";
import ScreenTitle from "./ScreenTitle.jsx";
import ExportImport from "./ExportImport.jsx";
import StorageStatus from "./StorageStatus.jsx";
import DiscogsTokenSettings from "./DiscogsTokenSettings.jsx";

/**
 * Collection-agnostic settings: one backup file for both wines and records.
 * The import writes straight to IndexedDB in one transaction (ADR-6), so both
 * hooks reload from the database afterwards rather than patching state.
 */
export default function SettingsScreen({ wineDB, recordDB }) {
  const reload = useCallback(
    () => Promise.all([wineDB.refresh(), recordDB.refresh()]),
    [wineDB.refresh, recordDB.refresh]
  );

  return (
    <div style={{ paddingTop: "var(--sp-3)" }}>
      <ScreenTitle>Innstillinger</ScreenTitle>
      <div className="stack">
        <StorageStatus />
        <hr className="divider" />
        <DiscogsTokenSettings />
        <hr className="divider" />
        <ExportImport wines={wineDB.wines} records={recordDB.records} onImported={reload} />
      </div>
    </div>
  );
}
