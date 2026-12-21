import { useEffect, useState } from "react";
import { actionsURL, latestWorkflow } from "../lib/dashboard.mjs";

type Workflow = {
  status: string;
  conclusion: string | null;
  createdAt: string;
  url: string;
  failedStage: string;
  stageUnavailable: boolean;
};

function statusLabel(workflow: Workflow) {
  if (workflow.status !== "completed") {
    return workflow.status === "in_progress" ? "W trakcie" : "W kolejce";
  }
  switch (workflow.conclusion) {
    case "success":
      return "Publikacja zakończona powodzeniem";
    case "failure":
      return "Publikacja nie powiodła się";
    case "cancelled":
      return "Uruchomienie anulowane";
    case "timed_out":
      return "Przekroczono limit czasu";
    default:
      return "Zakończono: " + (workflow.conclusion || "brak wyniku");
  }
}

function formatDate(value: string) {
  const date = new Date(value);
  return Number.isNaN(date.getTime())
    ? "data niedostępna"
    : new Intl.DateTimeFormat("pl-PL", {
        dateStyle: "medium",
        timeStyle: "short",
        timeZone: "Europe/Warsaw",
      }).format(date);
}

function safeRunUrl(value: string | undefined, repository: string) {
  try {
    const url = new URL(value || "");
    if (url.origin === "https://github.com") return url.href;
  } catch {
    return actionsURL(repository);
  }
  return actionsURL(repository);
}

export default function DashboardWorkflow({
  repository,
  branch,
}: {
  repository: string;
  branch: string;
}) {
  const [workflow, setWorkflow] = useState<Workflow | null>(null);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(true);
  const [refresh, setRefresh] = useState(0);

  useEffect(() => {
    let active = true;
    setLoading(true);
    setError("");
    latestWorkflow(repository, branch)
      .then((result) => {
        if (active) setWorkflow(result as Workflow | null);
      })
      .catch((reason: unknown) => {
        if (active)
          setError(
            reason instanceof Error
              ? reason.message
              : "Nie udało się pobrać statusu GitHub Actions.",
          );
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [repository, branch, refresh]);

  const runUrl = safeRunUrl(workflow?.url, repository);

  return (
    <section
      className="info-box dashboard-health"
      aria-labelledby="dashboard-workflow-heading"
      aria-live="polite"
    >
      <h2 id="dashboard-workflow-heading">Stan publikacji</h2>
      <p>
        Ostatnie uruchomienie GitHub Actions dla gałęzi{" "}
        <strong>{branch}</strong>. Panel pobiera tylko publiczne dane — nie
        potrzebuje tokenu.
      </p>
      {loading && <p role="status">Pobieram status publikacji…</p>}
      {!loading && error && (
        <div className="dashboard-alert" data-tone="error" role="alert">
          <p>{error}</p>
          <p>
            GitHub może ograniczać publiczne zapytania. Szczegóły sprawdzisz
            bezpośrednio w{" "}
            <a href={actionsURL(repository)} target="_blank" rel="noreferrer">
              GitHub Actions ↗
            </a>
            .
          </p>
        </div>
      )}
      {!loading && !error && !workflow && (
        <p>Nie znaleziono uruchomień tego workflow.</p>
      )}
      {!loading && !error && workflow && (
        <div
          className="dashboard-alert"
          data-tone={
            workflow.conclusion === "failure"
              ? "error"
              : workflow.status === "completed" &&
                  workflow.conclusion === "success"
                ? "success"
                : "neutral"
          }
        >
          <strong>{statusLabel(workflow)}</strong>
          <p>Uruchomiono: {formatDate(workflow.createdAt)}</p>
          {workflow.conclusion === "failure" &&
            (workflow.failedStage ? (
              <p>
                Nieudany etap: <strong>{workflow.failedStage}</strong>
              </p>
            ) : (
              <p>
                {workflow.stageUnavailable
                  ? "Nie udało się pobrać nazwy nieudanego etapu."
                  : "GitHub nie podał nazwy nieudanego etapu."}
              </p>
            ))}
          <a href={runUrl} target="_blank" rel="noreferrer">
            Otwórz uruchomienie i pełne logi ↗
          </a>
        </div>
      )}
      <button
        className="button dashboard-refresh"
        type="button"
        onClick={() => setRefresh((value) => value + 1)}
        disabled={loading}
      >
        Odśwież status
      </button>
    </section>
  );
}
