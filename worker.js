/**
 * Open Design CMS — GitHub API Proxy Worker
 *
 * One Worker per project. Reads/writes content JSON files via GitHub API.
 *
 * Setup:
 *   1. Create a Worker with this code
 *   2. Set secret: GITHUB_TOKEN (PAT with repo scope)
 *   3. Set variable: GITHUB_REPO = "user/repo"
 *   4. Route to: cms-proxy.yourdomain.com/*
 *
 * Usage:
 *   GET  /content/zh-TW.json  → returns { content: "...", sha: "..." }
 *   PUT  /content/zh-TW.json  → saves to GitHub, body: { content: "...", sha: "...", message: "..." }
 */
export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    const path = url.pathname;
    const repo = env.GITHUB_REPO || "ai-caseylai/fun-connect";
    const branch = env.GITHUB_BRANCH || "main";

    const cors = {
      "Access-Control-Allow-Origin": "*",
      "Access-Control-Allow-Headers": "Content-Type, Authorization",
      "Access-Control-Allow-Methods": "GET, PUT, OPTIONS",
    };
    if (request.method === "OPTIONS") return new Response(null, { headers: cors });

    const gh = (method, subpath, body) =>
      fetch(`https://api.github.com/repos/${repo}/${subpath}`, {
        method,
        headers: {
          Authorization: `Bearer ${env.GITHUB_TOKEN}`,
          "Content-Type": "application/json",
          Accept: "application/vnd.github.v3+json",
          "User-Agent": "od-cms-worker",
        },
        body: body ? JSON.stringify(body) : undefined,
      });

    // GET — read file, return JSON with decoded content
    if (request.method === "GET") {
      const filePath = path.replace(/^\//, "");
      if (!filePath) return Response.json({ ok: true }, { headers: cors });
      const res = await gh("GET", `contents/${filePath}`);
      const data = await res.json();
      if (data.content) {
        const raw = atob(data.content.replace(/\n/g, ""));
        const bytes = Uint8Array.from(raw, c => c.charCodeAt(0));
        const content = new TextDecoder("utf-8").decode(bytes);
        return Response.json({ content, sha: data.sha }, { headers: cors });
      }
      return Response.json({ error: "not found" }, { status: 404, headers: cors });
    }

    // PUT — save file
    if (request.method === "PUT") {
      const filePath = path.replace(/^\//, "");
      const body = await request.json();
      const contentStr = typeof body.content === "string" ? body.content : JSON.stringify(body.content, null, 2);
      const encoded = btoa(String.fromCharCode(...new TextEncoder().encode(contentStr)));

      let sha = body.sha;
      if (!sha) {
        const shaRes = await gh("GET", `contents/${filePath}`);
        const shaData = await shaRes.json();
        sha = shaData.sha;
      }

      const res = await gh("PUT", `contents/${filePath}`, {
        message: body.message || "Update via CMS",
        content: encoded,
        sha,
        branch,
      });
      return Response.json(await res.json(), { headers: cors });
    }

    return Response.json({ ok: true }, { headers: cors });
  },
};
