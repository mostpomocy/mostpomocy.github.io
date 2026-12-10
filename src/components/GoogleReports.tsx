import { useEffect, useState } from "react";
import { percentChange, reportPeriods } from "../lib/google-reports.mjs";

type Row = {
  dimensionValues?: { value: string }[];
  metricValues?: { value: string }[];
};
type ReportResult = { rows?: Row[] };
type SearchRow = {
  keys?: string[];
  clicks: number;
  impressions: number;
  ctr: number;
  position: number;
};
type SearchResult = { rows?: SearchRow[] };
type SearchSummary = Omit<SearchRow, "keys">;
type OAuthResponse = {
  access_token?: string;
  error?: string;
  error_description?: string;
};
type GoogleWindow = Window & {
  google?: {
    accounts?: {
      oauth2?: {
        initTokenClient: (options: {
          client_id: string;
          scope: string;
          callback: (response: OAuthResponse) => void;
          error_callback: (error: { type?: string }) => void;
        }) => { requestAccessToken: () => void };
      };
    };
  };
};

function errorMessage(error: unknown) {
  return error instanceof Error ? error.message : "nieznany błąd";
}

function rowValues(result: ReportResult) {
  return result.rows?.[0]?.metricValues?.map((metric) => metric.value) || [];
}

function searchSummary(result: SearchResult): SearchSummary {
  const row = result.rows?.[0];
  return {
    clicks: Number(row?.clicks || 0),
    impressions: Number(row?.impressions || 0),
    ctr: Number(row?.ctr || 0),
    position: Number(row?.position || 0),
  };
}

function searchRequest(period: { startDate: string; endDate: string }) {
  return { ...period, rowLimit: 10 };
}

function renderPercentChange(current: number, previous: number) {
  const change = percentChange(current, previous);
  if (change === null) return "brak danych do porównania";
  return `${change > 0 ? "+" : ""}${change.toFixed(1)}% vs poprzednie 28 dni`;
}

function renderDifference(
  current: number,
  previous: number,
  digits = 0,
  suffix = "",
) {
  const change = current - previous;
  return `${change > 0 ? "+" : ""}${change.toFixed(digits)}${suffix} vs poprzednie 28 dni`;
}

async function api<T>(url: string, body: unknown, token: string): Promise<T> {
  const response = await fetch(url, {
    method: "POST",
    headers: {
      Authorization: "Bearer " + token,
      "Content-Type": "application/json",
    },
    body: JSON.stringify(body),
  });
  let result: unknown;
  try {
    result = await response.json();
  } catch {
    throw Error(
      response.ok
        ? "Google API zwróciło nieczytelną odpowiedź."
        : `Błąd Google API (${response.status}).`,
    );
  }
  if (!response.ok) {
    const detail =
      typeof result === "object" &&
      result !== null &&
      "error" in result &&
      typeof result.error === "object" &&
      result.error !== null &&
      "message" in result.error &&
      typeof result.error.message === "string"
        ? result.error.message
        : `Błąd Google API (${response.status}).`;
    throw Error(detail);
  }
  return result as T;
}

export default function GoogleReports({
  clientId,
  propertyId,
  siteUrl,
}: {
  clientId: string;
  propertyId: string;
  siteUrl: string;
}) {
  const [client, setClient] = useState(clientId),
    [property, setProperty] = useState(propertyId),
    [ready, setReady] = useState(false),
    [message, setMessage] = useState(""),
    [gaMessage, setGaMessage] = useState(""),
    [stats, setStats] = useState<{
      current: string[];
      previous: string[];
    } | null>(null),
    [top, setTop] = useState<Row[]>([]),
    [campaigns, setCampaigns] = useState<Row[]>([]),
    [campaignMessage, setCampaignMessage] = useState(""),
    [busy, setBusy] = useState(false),
    [searchSummaryNow, setSearchSummaryNow] = useState<SearchSummary | null>(
      null,
    ),
    [searchSummaryPrevious, setSearchSummaryPrevious] =
      useState<SearchSummary | null>(null),
    [searchPages, setSearchPages] = useState<SearchRow[]>([]),
    [searchQueries, setSearchQueries] = useState<SearchRow[]>([]),
    [searchMessage, setSearchMessage] = useState("");

  useEffect(() => {
    if (!client.endsWith(".apps.googleusercontent.com")) return;
    const script = document.createElement("script");
    script.src = "https://accounts.google.com/gsi/client";
    script.async = true;
    script.onload = () => setReady(true);
    script.onerror = () =>
      setMessage("Nie udało się wczytać logowania Google. Sprawdź połączenie.");
    document.head.appendChild(script);
    return () => script.remove();
  }, [client]);

  async function load(token: string) {
    setBusy(true);
    setMessage("Pobieram prywatne raporty z Google…");
    setGaMessage("");
    setSearchMessage("");
    setStats(null);
    setTop([]);
    setCampaigns([]);
    setCampaignMessage("");
    setSearchSummaryNow(null);
    setSearchSummaryPrevious(null);
    setSearchPages([]);
    setSearchQueries([]);
    let gaLoaded = false;
    let campaignLoaded = false;
    const periods = reportPeriods();
    const analyticsBase =
      "https://analyticsdata.googleapis.com/v1beta/properties/" +
      property +
      ":runReport";
    const analyticsRequest = (
      period: { startDate: string; endDate: string },
      dimensions: { name: string }[] = [],
      metrics: { name: string }[] = [{ name: "activeUsers" }],
    ) => ({
      dateRanges: [period],
      ...(dimensions.length ? { dimensions } : {}),
      metrics,
    });

    try {
      const [current, previous, pages] = await Promise.all([
        api<ReportResult>(
          analyticsBase,
          analyticsRequest(
            periods.analytics.current,
            [],
            [
              { name: "activeUsers" },
              { name: "sessions" },
              { name: "screenPageViews" },
            ],
          ),
          token,
        ),
        api<ReportResult>(
          analyticsBase,
          analyticsRequest(
            periods.analytics.previous,
            [],
            [
              { name: "activeUsers" },
              { name: "sessions" },
              { name: "screenPageViews" },
            ],
          ),
          token,
        ),
        api<ReportResult>(
          analyticsBase,
          {
            ...analyticsRequest(
              periods.analytics.current,
              [{ name: "pagePath" }],
              [{ name: "screenPageViews" }],
            ),
            orderBys: [
              { metric: { metricName: "screenPageViews" }, desc: true },
            ],
            limit: "10",
          },
          token,
        ),
      ]);
      setStats({ current: rowValues(current), previous: rowValues(previous) });
      setTop(pages.rows || []);
      setGaMessage(
        "GA4: ostatnie 28 dni w porównaniu z poprzednimi 28 dniami.",
      );
      gaLoaded = true;
    } catch (error) {
      setStats(null);
      setTop([]);
      setGaMessage("Nie pobrano raportu GA4: " + errorMessage(error));
    }

    try {
      const campaign = await api<ReportResult>(
        analyticsBase,
        {
          ...analyticsRequest(
            periods.analytics.current,
            [
              { name: "pagePath" },
              { name: "deviceCategory" },
              { name: "operatingSystem" },
              { name: "browser" },
              { name: "city" },
            ],
            [{ name: "eventCount" }],
          ),
          dimensionFilter: {
            filter: {
              fieldName: "eventName",
              stringFilter: { matchType: "EXACT", value: "campaign_open" },
            },
          },
          orderBys: [{ metric: { metricName: "eventCount" }, desc: true }],
          limit: "100",
        },
        token,
      );
      setCampaigns(campaign.rows || []);
      setCampaignMessage(
        campaign.rows?.length
          ? "Zarejestrowane otwarcia po zgodzie na Analytics."
          : "Brak przetworzonych otwarć linków i QR w ostatnich 28 dniach.",
      );
      campaignLoaded = true;
    } catch (error) {
      setCampaigns([]);
      setCampaignMessage(
        "Nie udało się pobrać raportu linków i QR: " + errorMessage(error),
      );
    }

    try {
      const endpoint = (resource: string) =>
        "https://www.googleapis.com/webmasters/v3/sites/" +
        encodeURIComponent(resource) +
        "/searchAnalytics/query";
      const properties = [
        siteUrl.replace(/\/+$/, "") + "/",
        "sc-domain:" + new URL(siteUrl).hostname,
      ];
      const failures: string[] = [];
      let resource: string | undefined;
      let currentSummary: SearchResult | undefined;
      for (const candidate of properties) {
        try {
          currentSummary = await api<SearchResult>(
            endpoint(candidate),
            searchRequest(periods.searchConsole.current),
            token,
          );
          resource = candidate;
          break;
        } catch (error) {
          failures.push(`${candidate}: ${errorMessage(error)}`);
        }
      }
      if (!resource || !currentSummary)
        throw Error(
          "Brak dostępu do usługi Search Console. " + failures.join(" | "),
        );

      const [previous, pages, queries] = await Promise.allSettled([
        api<SearchResult>(
          endpoint(resource),
          searchRequest(periods.searchConsole.previous),
          token,
        ),
        api<SearchResult>(
          endpoint(resource),
          {
            ...searchRequest(periods.searchConsole.current),
            dimensions: ["page"],
          },
          token,
        ),
        api<SearchResult>(
          endpoint(resource),
          {
            ...searchRequest(periods.searchConsole.current),
            dimensions: ["query"],
          },
          token,
        ),
      ]);
      setSearchSummaryNow(searchSummary(currentSummary));
      const errors: string[] = [];
      if (previous.status === "fulfilled")
        setSearchSummaryPrevious(searchSummary(previous.value));
      else {
        setSearchSummaryPrevious(null);
        errors.push("porównanie okresów: " + errorMessage(previous.reason));
      }
      if (pages.status === "fulfilled") setSearchPages(pages.value.rows || []);
      else {
        setSearchPages([]);
        errors.push("popularne strony: " + errorMessage(pages.reason));
      }
      if (queries.status === "fulfilled")
        setSearchQueries(queries.value.rows || []);
      else {
        setSearchQueries([]);
        errors.push("zapytania: " + errorMessage(queries.reason));
      }
      setSearchMessage(
        `Search Console: dane do ${periods.searchConsole.current.endDate}, usługa ${resource}.` +
          (errors.length ? " Nie pobrano: " + errors.join(" · ") : ""),
      );
      setMessage(
        errors.length || !gaLoaded || !campaignLoaded
          ? "Raporty Google pobrane częściowo. Szczegóły znajdują się przy sekcjach."
          : "Raporty Google pobrane. Prywatne dane są dostępne tylko w tej sesji przeglądarki.",
      );
    } catch (error) {
      setSearchSummaryNow(null);
      setSearchSummaryPrevious(null);
      setSearchPages([]);
      setSearchQueries([]);
      setSearchMessage("Nie pobrano Search Console: " + errorMessage(error));
      setMessage("Raporty pobrane częściowo. " + errorMessage(error));
    } finally {
      setBusy(false);
    }
  }

  function connect() {
    if (
      !/^\d+$/.test(property) ||
      !client.endsWith(".apps.googleusercontent.com")
    ) {
      setMessage(
        "Wpisz poprawny numer usługi GA4 oraz publiczny OAuth Client ID aplikacji internetowej.",
      );
      return;
    }
    const oauth = (window as GoogleWindow).google?.accounts?.oauth2;
    if (!oauth) {
      setMessage("Poczekaj na wczytanie Google lub sprawdź blokadę skryptów.");
      return;
    }
    const tokenClient = oauth.initTokenClient({
      client_id: client,
      scope:
        "https://www.googleapis.com/auth/analytics.readonly https://www.googleapis.com/auth/webmasters.readonly",
      callback: (response) =>
        response.access_token
          ? load(response.access_token)
          : setMessage(
              "Google nie udzieliło dostępu: " +
                (response.error_description ||
                  response.error ||
                  "brak tokenu") +
                ". Możesz otworzyć raport bezpośrednio w Google.",
            ),
      error_callback: (error) =>
        setMessage(
          "Logowanie nie zostało zakończone (" +
            (error.type || "przerwane") +
            "). Sprawdź dostęp i autoryzowane źródło https://mostpomocy.pl w Google Cloud.",
        ),
    });
    tokenClient.requestAccessToken();
  }

  return (
    <section className="follow-box" aria-labelledby="google-reports-heading">
      <h2 id="google-reports-heading">Twoje raporty Google</h2>
      <p>
        Prywatne dane z GA4 i Search Console pobierzesz po zalogowaniu Google.
        Token dostępu nie jest zapisywany; raporty są widoczne tylko w tej sesji
        przeglądarki.
      </p>
      <details>
        <summary>Ustaw połączenie z Google</summary>
        <p>
          W Google Cloud włącz Analytics Data API i Search Console API, utwórz
          klienta OAuth typu „aplikacja internetowa” i dodaj autoryzowane źródło
          https://mostpomocy.pl. Wklej publiczny Client ID oraz numer usługi GA4
          w ustawieniach Pages CMS albo poniżej. Nie wpisuj klucza prywatnego
          ani Client Secret.
        </p>
        <label>
          Publiczny Google OAuth Client ID
          <input
            value={client}
            onChange={(event) => {
              setReady(false);
              setClient(event.target.value);
            }}
            autoComplete="off"
          />
        </label>
        <label>
          Numer usługi GA4
          <input
            value={property}
            onChange={(event) => setProperty(event.target.value)}
            inputMode="numeric"
          />
        </label>
      </details>
      <button
        className="button dark"
        onClick={connect}
        disabled={!ready || !property || busy}
      >
        {busy ? "Pobieram raporty…" : "Zaloguj w Google i pobierz raporty"}
      </button>
      <p role="status">{message}</p>
      <p>
        <a
          href="https://analytics.google.com/analytics/web/#/a389862968p531159356/realtime/overview"
          target="_blank"
          rel="noopener noreferrer"
        >
          Pomiar na żywo ↗
        </a>{" "}
        ·{" "}
        <a
          href="https://analytics.google.com/analytics/web/#/analysis/a389862968p531159356/edit/UXaAE-XkSHOqHHa0lUNxUA"
          target="_blank"
          rel="noopener noreferrer"
        >
          Raport linków i QR ↗
        </a>
      </p>
      {gaMessage && <p role="status">{gaMessage}</p>}
      {campaignMessage && <p role="status">{campaignMessage}</p>}
      {campaigns.length > 0 && (
        <div className="report-table-wrap">
          <h3>Otwarcia krótkich linków i QR · 28 dni</h3>
          <table className="report-table">
            <thead>
              <tr>
                {[
                  "Strona / krótki adres",
                  "Urządzenie",
                  "System",
                  "Przeglądarka",
                  "Miasto (przybliżone)",
                  "Otwarcia",
                ].map((heading) => (
                  <th key={heading}>{heading}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {campaigns.map((row, index) => (
                <tr key={index}>
                  {row.dimensionValues?.map((value, dimensionIndex) => (
                    <td key={dimensionIndex}>{value.value}</td>
                  ))}
                  <td>{row.metricValues?.[0]?.value}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
      {stats && (
        <div>
          <h3>GA4 · 28 dni vs poprzednie 28 dni</h3>
          <div className="dashboard-stats">
            {["Aktywni użytkownicy", "Sesje", "Odsłony"].map((name, index) => (
              <div className="dashboard-stat" key={name}>
                <strong>
                  {Number(stats.current[index] || 0).toLocaleString("pl-PL")}
                </strong>
                <span>{name}</span>
                <small>
                  {renderPercentChange(
                    Number(stats.current[index] || 0),
                    Number(stats.previous[index] || 0),
                  )}
                </small>
              </div>
            ))}
          </div>
        </div>
      )}
      {top.length > 0 && (
        <div className="report-table-wrap">
          <h3>Najczęściej czytane strony · 28 dni</h3>
          <table className="report-table">
            <thead>
              <tr>
                <th>Strona</th>
                <th>Odsłony</th>
              </tr>
            </thead>
            <tbody>
              {top.map((row, index) => (
                <tr key={index}>
                  <td>{row.dimensionValues?.[0]?.value}</td>
                  <td>{row.metricValues?.[0]?.value}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
      {searchMessage && <p role="status">{searchMessage}</p>}
      {searchSummaryNow && (
        <div>
          <h3>Search Console · 28 dni do 3 dni temu</h3>
          {searchSummaryPrevious ? (
            <div className="dashboard-stats">
              {[
                {
                  label: "Kliknięcia",
                  value: searchSummaryNow.clicks,
                  previous: searchSummaryPrevious.clicks,
                },
                {
                  label: "Wyświetlenia",
                  value: searchSummaryNow.impressions,
                  previous: searchSummaryPrevious.impressions,
                },
                {
                  label: "CTR",
                  value: searchSummaryNow.ctr * 100,
                  previous: searchSummaryPrevious.ctr * 100,
                  suffix: "%",
                  differenceSuffix: " p.p.",
                  digits: 2,
                },
                {
                  label: "Śr. pozycja",
                  value: searchSummaryNow.position,
                  previous: searchSummaryPrevious.position,
                  digits: 1,
                },
              ].map((metric) => (
                <div className="dashboard-stat" key={metric.label}>
                  <strong>
                    {metric.value.toLocaleString("pl-PL", {
                      maximumFractionDigits: metric.digits || 0,
                    })}
                    {metric.suffix || ""}
                  </strong>
                  <span>{metric.label}</span>
                  <small>
                    {renderDifference(
                      metric.value,
                      metric.previous,
                      metric.digits || 0,
                      metric.differenceSuffix || "",
                    )}
                  </small>
                </div>
              ))}
            </div>
          ) : (
            <p>
              Kliknięcia: {searchSummaryNow.clicks.toLocaleString("pl-PL")} ·
              wyświetlenia:{" "}
              {searchSummaryNow.impressions.toLocaleString("pl-PL")}
            </p>
          )}
        </div>
      )}
      {searchPages.length > 0 && (
        <div className="report-table-wrap">
          <h3>Strony z wyników Google</h3>
          <table className="report-table">
            <thead>
              <tr>
                <th>Strona</th>
                <th>Kliknięcia</th>
                <th>Wyświetlenia</th>
                <th>CTR</th>
                <th>Śr. pozycja</th>
              </tr>
            </thead>
            <tbody>
              {searchPages.map((row, index) => (
                <tr key={row.keys?.[0] || index}>
                  <td>{row.keys?.[0]}</td>
                  <td>{row.clicks.toLocaleString("pl-PL")}</td>
                  <td>{row.impressions.toLocaleString("pl-PL")}</td>
                  <td>
                    {(row.ctr * 100).toLocaleString("pl-PL", {
                      maximumFractionDigits: 1,
                    })}
                    %
                  </td>
                  <td>
                    {row.position.toLocaleString("pl-PL", {
                      maximumFractionDigits: 1,
                    })}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
      {searchQueries.length > 0 && (
        <div className="report-table-wrap">
          <h3>Zapytania prowadzące do strony</h3>
          <table className="report-table">
            <thead>
              <tr>
                <th>Zapytanie</th>
                <th>Kliknięcia</th>
                <th>Wyświetlenia</th>
                <th>CTR</th>
                <th>Śr. pozycja</th>
              </tr>
            </thead>
            <tbody>
              {searchQueries.map((row, index) => (
                <tr key={row.keys?.[0] || index}>
                  <td>{row.keys?.[0]}</td>
                  <td>{row.clicks.toLocaleString("pl-PL")}</td>
                  <td>{row.impressions.toLocaleString("pl-PL")}</td>
                  <td>
                    {(row.ctr * 100).toLocaleString("pl-PL", {
                      maximumFractionDigits: 1,
                    })}
                    %
                  </td>
                  <td>
                    {row.position.toLocaleString("pl-PL", {
                      maximumFractionDigits: 1,
                    })}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </section>
  );
}
