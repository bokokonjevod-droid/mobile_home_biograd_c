export async function onRequest(context) {
  const { request, env } = context;
  const url = new URL(request.url);
  const site = url.searchParams.get("site") || "biograd";

  if (!env.DB) {
    return Response.json({ ok: false, error: "Missing D1 binding DB" }, { status: 500 });
  }

  const adminPassword = env.ADMIN_PASSWORD || "Glamour01";

  if (request.method === "OPTIONS") {
    return new Response(null, {
      status: 204,
      headers: {
        "Access-Control-Allow-Origin": "*",
        "Access-Control-Allow-Methods": "GET, POST, OPTIONS",
        "Access-Control-Allow-Headers": "Content-Type"
      }
    });
  }

  if (request.method === "GET") {
    const result = await env.DB
      .prepare("SELECT date FROM bookings WHERE site = ? ORDER BY date")
      .bind(site)
      .all();

    return Response.json({
      ok: true,
      site,
      dates: (result.results || []).map(row => row.date)
    });
  }

  if (request.method === "POST") {
    let body;
    try {
      body = await request.json();
    } catch (err) {
      return Response.json({ ok: false, error: "Invalid JSON" }, { status: 400 });
    }

    if (body.password !== adminPassword) {
      return Response.json({ ok: false, error: "Wrong password" }, { status: 401 });
    }

    if (!Array.isArray(body.dates)) {
      return Response.json({ ok: false, error: "Invalid dates" }, { status: 400 });
    }

    const cleanDates = [...new Set(body.dates)]
      .filter(date => /^\d{4}-\d{2}-\d{2}$/.test(date))
      .sort();

    await env.DB
      .prepare("DELETE FROM bookings WHERE site = ?")
      .bind(site)
      .run();

    for (const date of cleanDates) {
      await env.DB
        .prepare("INSERT OR IGNORE INTO bookings (site, date) VALUES (?, ?)")
        .bind(site, date)
        .run();
    }

    return Response.json({ ok: true, site, saved: cleanDates.length });
  }

  return Response.json({ ok: false, error: "Method not allowed" }, { status: 405 });
}
