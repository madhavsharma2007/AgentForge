import { NextRequest } from "next/server";
import { getSupabaseAdmin } from "@/lib/supabase-admin";
import { getAppUrl } from "@/lib/utils";
import type { AgentTheme } from "@/types";

export const dynamic = "force-dynamic";

export async function GET(
  req: NextRequest,
  { params }: { params: { slug: string } }
) {
  const origin = req.nextUrl.origin || getAppUrl();
  let primaryColor = "#6366f1";
  let bubblePosition: "bottom-right" | "bottom-left" = "bottom-right";
  let launcherLabel = "Chat with us";

  try {
    const db = getSupabaseAdmin();
    const { data: agent } = await db
      .from("agents")
      .select("theme, name")
      .eq("slug", params.slug)
      .maybeSingle();

    if (agent?.theme) {
      const t = agent.theme as AgentTheme;
      primaryColor = t.primaryColor || primaryColor;
      bubblePosition = t.bubblePosition || bubblePosition;
      launcherLabel = t.launcherLabel || launcherLabel;
    }
  } catch {
    // Serve widget with default colors if DB not configured yet
  }

  const embedUrl = `${origin}/embed/${encodeURIComponent(params.slug)}`;
  const sideProp = bubblePosition === "bottom-left" ? "left: 20px;" : "right: 20px;";

  const js = `(function(){
  if (window.__AGENTFORGE_WIDGET_LOADED__) return;
  window.__AGENTFORGE_WIDGET_LOADED__ = true;
  var host = document.createElement('div');
  host.id = 'agentforge-widget-host';
  host.style.cssText = 'position:fixed;bottom:20px;${sideProp}z-index:2147483647;font-family:system-ui,-apple-system,sans-serif;';
  document.body.appendChild(host);
  var shadow = host.attachShadow({ mode: 'open' });
  var style = document.createElement('style');
  style.textContent = \`
    .af-btn {
      display:flex;align-items:center;gap:8px;cursor:pointer;border:none;
      background:${primaryColor};color:#fff;padding:12px 18px;border-radius:9999px;
      font-size:14px;font-weight:600;box-shadow:0 10px 25px rgba(0,0,0,0.18);
      transition:transform .18s ease, box-shadow .18s ease;
    }
    .af-btn:hover { transform: translateY(-2px); box-shadow:0 14px 30px rgba(0,0,0,0.22); }
    .af-panel {
      display:none;position:fixed;bottom:84px;${sideProp}width:380px;max-width:calc(100vw - 32px);
      height:580px;max-height:calc(100vh - 110px);border-radius:16px;overflow:hidden;
      box-shadow:0 20px 50px rgba(0,0,0,0.25);background:#fff;border:1px solid rgba(0,0,0,0.08);
    }
    .af-panel.open { display:block; animation:af-in .2s ease-out; }
    .af-iframe { width:100%;height:100%;border:0;display:block; }
    @keyframes af-in { from { opacity:0; transform:translateY(10px) scale(.98); } to { opacity:1; transform:none; } }
  \`;
  shadow.appendChild(style);
  var panel = document.createElement('div');
  panel.className = 'af-panel';
  var iframe = document.createElement('iframe');
  iframe.className = 'af-iframe';
  iframe.src = ${JSON.stringify(embedUrl)};
  iframe.title = 'AI Chat Assistant';
  iframe.allow = 'microphone';
  panel.appendChild(iframe);
  var btn = document.createElement('button');
  btn.className = 'af-btn';
  btn.setAttribute('aria-label', 'Open chat');
  btn.innerHTML = '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z"/></svg><span></span>';
  btn.querySelector('span').textContent = ${JSON.stringify(launcherLabel)};
  var open = false;
  btn.addEventListener('click', function(){
    open = !open;
    panel.classList.toggle('open', open);
    btn.querySelector('span').textContent = open ? 'Close' : ${JSON.stringify(launcherLabel)};
  });
  shadow.appendChild(panel);
  shadow.appendChild(btn);
})();`;

  return new Response(js, {
    headers: {
      "Content-Type": "application/javascript; charset=utf-8",
      "Access-Control-Allow-Origin": "*",
      "Cache-Control": "public, max-age=60",
    },
  });
}
