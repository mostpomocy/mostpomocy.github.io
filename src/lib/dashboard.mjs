function messageFrom(response, result) {
  if (
    typeof result === "object" &&
    result !== null &&
    "message" in result &&
    typeof result.message === "string"
  )
    return `GitHub API (${response.status}): ${result.message}`;
  return `GitHub API zwróciło błąd (${response.status}).`;
}

async function getJSON(url, fetcher) {
  const response = await fetcher(url, {
    headers: {
      Accept: "application/vnd.github+json",
      "X-GitHub-Api-Version": "2022-11-28",
    },
  });
  let result;
  try {
    result = await response.json();
  } catch {
    throw new Error("GitHub API zwróciło nieczytelną odpowiedź.");
  }
  if (!response.ok) throw new Error(messageFrom(response, result));
  return result;
}

export function actionsURL(repository) {
  const [owner, name] = repository.split("/");
  return `https://github.com/${encodeURIComponent(owner)}/${encodeURIComponent(name)}/actions`;
}

export async function latestWorkflow(repository, branch, fetcher = fetch) {
  const [owner, name, extra] = repository.split("/");
  if (!owner || !name || extra)
    throw new Error("Nieprawidłowa nazwa repozytorium.");

  const repoURL = `https://api.github.com/repos/${encodeURIComponent(owner)}/${encodeURIComponent(name)}`;
  const query = new URLSearchParams({ branch, per_page: "1" });
  const runsResult = await getJSON(
    `${repoURL}/actions/workflows/pages.yml/runs?${query}`,
    fetcher,
  );
  const run = runsResult.workflow_runs?.[0];
  if (!run) return null;

  let failedStage = "";
  let stageUnavailable = false;
  if (run.conclusion === "failure") {
    try {
      const jobsResult = await getJSON(
        `${repoURL}/actions/runs/${encodeURIComponent(run.id)}/jobs?per_page=100`,
        fetcher,
      );
      const failedJob = jobsResult.jobs?.find(
        (job) => job.conclusion === "failure",
      );
      const failedStep = failedJob?.steps?.find(
        (step) => step.conclusion === "failure",
      );
      failedStage = failedStep?.name || failedJob?.name || "";
    } catch {
      stageUnavailable = true;
    }
  }

  return {
    status: run.status,
    conclusion: run.conclusion,
    createdAt: run.created_at,
    url: run.html_url,
    failedStage,
    stageUnavailable,
  };
}

function plainText(value = "") {
  return value
    .replace(/<[^>]*>/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

function readinessItem(resource, record) {
  if (record.status === "trashed") return null;

  const issues = [];
  if (record.status === "draft")
    issues.push("Szkic — treść nie jest widoczna na stronie.");
  if (!plainText(record.excerpt))
    issues.push("Brak krótkiego opisu (zajawki).");
  if (!plainText(record.body)) issues.push("Brak treści.");
  if (!record.seo_title?.trim()) issues.push("Brak tytułu SEO.");
  if (!record.seo_description?.trim()) issues.push("Brak opisu SEO.");
  if (record.image && !record.image_alt?.trim())
    issues.push("Zdjęcie główne nie ma opisu alternatywnego.");
  if (resource === "posts" && !record.category_id)
    issues.push("Nie wybrano kategorii artykułu.");

  if (!issues.length) return null;
  return {
    id: record.id,
    title: record.title,
    resource,
    resourceLabel: resource === "posts" ? "Artykuł" : "Podstrona",
    issues,
  };
}

export function publicationReadiness({ posts = [], pages = [] } = {}) {
  return [
    ...posts.map((post) => readinessItem("posts", post)),
    ...pages.map((page) => readinessItem("pages", page)),
  ].filter((item) => item !== null);
}
