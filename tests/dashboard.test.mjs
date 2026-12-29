import test from "node:test";
import assert from "node:assert/strict";
import {
  actionsURL,
  latestWorkflow,
  publicationReadiness,
} from "../src/lib/dashboard.mjs";

const response = (body, status = 200) => ({
  ok: status >= 200 && status < 300,
  status,
  json: async () => body,
});

test("latest workflow reports the failed step without authentication", async () => {
  const requests = [];
  const result = await latestWorkflow(
    "owner/site",
    "main",
    async (url, options) => {
      requests.push({ url, options });
      if (url.includes("/workflows/"))
        return response({
          workflow_runs: [
            {
              id: 42,
              status: "completed",
              conclusion: "failure",
              created_at: "2026-01-02T03:04:05Z",
              html_url: "https://github.com/owner/site/actions/runs/42",
            },
          ],
        });
      return response({
        jobs: [
          {
            conclusion: "failure",
            name: "build",
            steps: [{ name: "Run npm run test:output", conclusion: "failure" }],
          },
        ],
      });
    },
  );

  assert.equal(result.failedStage, "Run npm run test:output");
  assert.equal(result.stageUnavailable, false);
  assert.equal(requests.length, 2);
  assert.ok(requests.every(({ options }) => !options.headers.Authorization));
  assert.match(requests[0].url, /branch=main/);
});

test("workflow lookup distinguishes no runs and surfaces API errors", async () => {
  assert.equal(
    await latestWorkflow("owner/site", "main", async () =>
      response({ workflow_runs: [] }),
    ),
    null,
  );
  await assert.rejects(
    latestWorkflow("owner/site", "main", async () =>
      response({ message: "API rate limit exceeded" }, 403),
    ),
    /API rate limit exceeded/,
  );
  assert.equal(
    actionsURL("owner/site"),
    "https://github.com/owner/site/actions",
  );
});

test("workflow status remains visible when GitHub cannot return failed job details", async () => {
  let requestCount = 0;
  const result = await latestWorkflow("owner/site", "main", async () => {
    requestCount++;
    return requestCount === 1
      ? response({
          workflow_runs: [
            {
              id: 42,
              status: "completed",
              conclusion: "failure",
              created_at: "2026-01-02T03:04:05Z",
              html_url: "https://github.com/owner/site/actions/runs/42",
            },
          ],
        })
      : response({ message: "API rate limit exceeded" }, 403);
  });

  assert.equal(result.conclusion, "failure");
  assert.equal(result.stageUnavailable, true);
  assert.equal(result.failedStage, "");
});

test("publication readiness lists draft and incomplete records with reasons", () => {
  const items = publicationReadiness({
    posts: [
      {
        id: "draft-id",
        title: "Nowy poradnik",
        status: "draft",
        excerpt: "",
        body: "",
        seo_title: "",
        seo_description: "",
        category_id: "",
        image: "/uploads/photo.jpg",
        image_alt: "",
      },
    ],
    pages: [
      {
        id: "trashed-id",
        title: "Usunięta strona",
        status: "trashed",
      },
    ],
  });

  assert.equal(items.length, 1);
  assert.equal(items[0].resource, "posts");
  assert.ok(
    items[0].issues.includes("Szkic — treść nie jest widoczna na stronie."),
  );
  assert.ok(
    items[0].issues.includes("Zdjęcie główne nie ma opisu alternatywnego."),
  );
  assert.ok(items[0].issues.includes("Nie wybrano kategorii artykułu."));
});
