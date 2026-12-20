// One place that turns a proxy error into a sentence for the user. Every search
// failure used to read "Fikk ikke kontakt …", whether the phone was offline, the
// app token was wrong, a key was missing in the Worker or the upstream was
// throttling us — which made a broken setup look like a flaky network.
//
// `service` is the name the user knows ("Vinmonopolet", "Discogs").

export function searchErrorKind(err) {
  if (!err) return null;
  const { code, reason } = err;
  if (code === "not_configured" || (typeof reason === "string" && reason.endsWith("_not_configured"))) {
    return "not_configured";
  }
  if (code === "network") return "network";
  // The phone's own Discogs token (Settings), when the app talks to Discogs directly.
  if (reason === "discogs_token_invalid") return "own_token_invalid";
  if (reason === "discogs_blocked") return "own_token_blocked";
  // Older proxies passed the upstream's own 401 straight through, tagged
  // "upstream_error"; only "unauthorized" (or no reason) is our token gate.
  if (code === 401) return reason === "upstream_error" ? "upstream_auth" : "app_token";
  if (code === 429) return "rate_limited";
  if (reason === "upstream_auth") return "upstream_auth";
  if (code === 501 || reason === "barcode_unsupported") return "barcode_unsupported";
  if (reason === "upstream_timeout") return "timeout";
  return "other";
}

export function searchErrorText(err, service) {
  const text = baseText(err, service);
  if (text && err?.hint === "add_discogs_token") {
    return `${text} Tips: legg inn ditt eget Discogs-token under Innstillinger, så søker telefonen direkte og slipper køen.`;
  }
  return text;
}

function baseText(err, service) {
  switch (searchErrorKind(err)) {
    case null:
      return null;
    case "not_configured":
      return `${service}-søk er ikke satt opp ennå. Bruk «Legg til manuelt» i stedet.`;
    case "network":
      return "Fikk ikke kontakt med søketjenesten. Sjekk at du er på nett, og prøv igjen.";
    case "app_token":
      return `Appen er ikke riktig koblet til søketjenesten (app-nøkkelen stemmer ikke). ${service}-søk virker ikke før det er rettet — legg til manuelt så lenge.`;
    case "upstream_auth":
      return `${service} godtar ikke nøkkelen søketjenesten bruker. Søket virker ikke før nøkkelen er byttet — legg til manuelt så lenge.`;
    case "rate_limited":
      return `${service} tar ikke imot flere søk akkurat nå. Vent et minutt og prøv igjen, eller legg til manuelt.`;
    case "own_token_invalid":
      return `${service} godtar ikke tokenet som er lagt inn under Innstillinger. Lag et nytt token og legg det inn på nytt.`;
    case "own_token_blocked":
      return `${service} avviste søket. Er tokenet under Innstillinger fortsatt gyldig? Har du søkt mye, vent et minutt og prøv igjen.`;
    case "barcode_unsupported":
      return `${service} har ikke strekkodesøk. Søk på navnet, eller legg til manuelt.`;
    case "timeout":
      return `${service} svarte ikke i tide. Prøv igjen om litt, eller legg til manuelt.`;
    default:
      return `Søket hos ${service} feilet. Prøv igjen om litt, eller legg til manuelt.`;
  }
}
