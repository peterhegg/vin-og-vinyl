import { useCallback } from "react";
import ExportImport from "./ExportImport.jsx";
import StorageStatus from "./StorageStatus.jsx";
import FillTracks from "./FillTracks.jsx";
import DeviceKeySettings from "./DeviceKeySettings.jsx";
import DiscogsTokenSettings from "./DiscogsTokenSettings.jsx";
import Icon from "./Icon.jsx";

/**
 * "Mer": the way to the statistics, where the collection lives, the backup
 * file (one for both wines and records), the phone's connection and the Discogs token. The import writes straight to IndexedDB in
 * one transaction (ADR-6), so both hooks reload from the database afterwards
 * rather than patching state.
 */
export default function MoreScreen({ wineDB, recordDB, onStats }) {
  const reload = useCallback(
    () => Promise.all([wineDB.refresh(), recordDB.refresh()]),
    [wineDB.refresh, recordDB.refresh]
  );

  return (
    <div className="screen">
      <header className="head-row">
        <h1 className="t-screen">Mer</h1>
      </header>
      <ul className="menu menu-block">
        <li>
          <button
            type="button"
            className="menu-row"
            // Straight to vinyl when that is the only thing there is to count.
            onClick={() => onStats(wineDB.wines.length === 0 && recordDB.records.length > 0 ? "vinyl" : "wine")}
          >
            <Icon name="chart" />
            <span className="menu-text">Statistikk</span>
          </button>
        </li>
      </ul>
      <ExportImport
        wines={wineDB.wines}
        records={recordDB.records}
        onImported={reload}
        status={<StorageStatus />}
      />
      <DeviceKeySettings />
      <FillTracks recordDB={recordDB} />
      <DiscogsTokenSettings />
    </div>
  );
}
