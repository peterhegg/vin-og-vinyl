import { bySide, playingTimeText } from "../tracklist.js";

/** Rows that share a role, as "role → names". */
function byRole(rows) {
  const roles = new Map();
  for (const { role, name } of rows) {
    if (!roles.has(role)) roles.set(role, []);
    roles.get(role).push(name);
  }
  return [...roles];
}

const Group = ({ title, children }) => (
  <details className="more">
    <summary className="t-label">{title}</summary>
    {children}
  </details>
);

const Roles = ({ rows }) => (
  <ul className="stack-sm">
    {byRole(rows).map(([role, names]) => (
      <li key={role}>
        <span className="t-small soft">{role || "Medvirkende"}</span>
        <br />
        {names.join(", ")}
      </li>
    ))}
  </ul>
);

function Tracks({ tracks }) {
  return bySide(tracks).map((group, i) => {
    const time = playingTimeText(group.tracks);
    return (
      <div key={i} className="side">
        {(group.side || time) && (
          <h3 className="side-head t-label">
            <span>{group.side ? `Side ${group.side}` : "Spor"}</span>
            {time && <span className="tabular soft">{time}</span>}
          </h3>
        )}
        <ul>
          {group.tracks.map((t, j) =>
            t.heading ? (
              <li key={j} className="track-heading t-small soft">
                {t.title}
              </li>
            ) : (
              <li key={j} className="track">
                <span className="t-small soft tabular">{t.position}</span>
                <span className="track-title">
                  {t.title}
                  {(t.artists || t.credits) && (
                    <span className="t-small soft">{[t.artists, t.credits].filter(Boolean).join(" · ")}</span>
                  )}
                </span>
                <span className="t-small tabular">{t.duration}</span>
              </li>
            )
          )}
        </ul>
      </div>
    );
  });
}

/**
 * Track list, sides and playing time, and who made the pressing. Takes a stored
 * record or a fresh release; parts without data are left out.
 */
export default function ReleaseDetails({ data, open = false }) {
  const { tracks = [], credits = [], companies = [], runouts = [] } = data;
  const notes = data.releaseNotes ?? data.notes;
  const total = playingTimeText(tracks);
  const count = tracks.filter((t) => !t.heading).length;

  return (
    <div className="release-details">
      {count > 0 && (
        <details className="more" open={open}>
          <summary className="t-label">
            {count} spor{total && ` · ${total}`}
          </summary>
          <Tracks tracks={tracks} />
        </details>
      )}
      {credits.length > 0 && (
        <Group title="Medvirkende">
          <Roles rows={credits} />
        </Group>
      )}
      {companies.length > 0 && (
        <Group title="Presseri, studio og selskaper">
          <Roles rows={companies} />
        </Group>
      )}
      {runouts.length > 0 && (
        <Group title="Utløpsrillen (matriks)">
          <p className="hint">Sammenlign med det som er risset inn mellom musikken og etiketten.</p>
          <ul className="stack-sm">
            {runouts.map((r, i) => (
              <li key={i}>
                <span className="pre-wrap">{r.value}</span>
                {r.description && <span className="t-small soft"> ({r.description})</span>}
              </li>
            ))}
          </ul>
        </Group>
      )}
      {notes && (
        <Group title="Merknader fra Discogs">
          <p className="t-meta pre-wrap">{notes}</p>
        </Group>
      )}
    </div>
  );
}
