/* SnippetLib: single page app. No build step; content comes from content/data.js */
(function () {
  "use strict";

  var DATA = window.SNIPPET_DATA || { topics: [] };
  var TOPICS = DATA.topics;
  var $ = function (s, el) { return (el || document).querySelector(s); };
  var $$ = function (s, el) { return Array.prototype.slice.call((el || document).querySelectorAll(s)); };

  var LANG_NAMES = {
    csharp: "C#", cs: "C#", python: "Python", py: "Python", powershell: "PowerShell", ps1: "PowerShell",
    yaml: "YAML", yml: "YAML", bash: "Bash", sh: "Shell", shell: "Shell", json: "JSON", jsonl: "JSONL", hcl: "Terraform",
    terraform: "Terraform", tf: "Terraform", docker: "Dockerfile", dockerfile: "Dockerfile", bicep: "Bicep",
    typescript: "TypeScript", ts: "TypeScript", javascript: "JavaScript", js: "JavaScript", sql: "SQL",
    kql: "KQL", ini: "INI", text: "Text", markdown: "Markdown", http: "HTTP", promql: "PromQL", xml: "XML"
  };
  var PRISM_ALIAS = { cs: "csharp", py: "python", ps1: "powershell", yml: "yaml", sh: "bash", shell: "bash",
    terraform: "hcl", tf: "hcl", dockerfile: "docker", bicep: "typescript", ts: "typescript", js: "javascript",
    kql: "sql", jsonl: "json", promql: "sql", http: "ini", text: "none", xml: "markup" };

  // ---------- Index ----------
  var ENTRIES = [];
  TOPICS.forEach(function (t, ti) {
    t.count = 0;
    t.num = ti + 1;
    t.sections.forEach(function (s, si) {
      s.num = si + 1;
      s.entries.forEach(function (e, ei) {
        t.count++;
        e.num = s.num + "." + (ei + 1);
        e.topic = t; e.section = s.title;
        e.plain = e.body.replace(/```[\s\S]*?```/g, " ").replace(/[#*_>`|\[\]()]/g, " ").replace(/\s+/g, " ").trim();
        e.codeText = (e.body.match(/```[\s\S]*?```/g) || []).join(" ").toLowerCase();
        e.searchTitle = e.title.toLowerCase();
        e.searchTags = e.tags.join(" ").toLowerCase();
        e.searchPlain = e.plain.toLowerCase();
        ENTRIES.push(e);
      });
    });
  });

  function esc(s) {
    return String(s).replace(/[&<>"']/g, function (c) {
      return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c];
    });
  }

  // ---------- Markdown ----------
  var renderer = new marked.Renderer();
  renderer.code = function (tok) {
    var info = (tok.lang || "").trim();
    var parts = info.split(/\s+/);
    var lang = (parts.shift() || "text").toLowerCase();
    var label = parts.join(" ");
    if (lang === "mermaid") {
      return '<div class="diagram" data-src="' + esc(tok.text) + '"></div>' +
        (label ? '<div class="diagram-cap">' + esc(label) + "</div>" : "");
    }
    return '<div class="code-src" data-lang="' + esc(lang) + '" data-label="' + esc(label) + '"><pre><code>' +
      esc(tok.text) + "</code></pre></div>";
  };
  marked.use({ renderer: renderer, gfm: true, breaks: false });

  function md(src) { return marked.parse(src || ""); }

  // Group consecutive code blocks into a tabbed panel, then highlight.
  function enhanceCode(root, noSetup) {
    var srcs = $$(".code-src", root);
    var groups = [];
    srcs.forEach(function (el) {
      var last = groups[groups.length - 1];
      var prev = el.previousElementSibling;
      if (last && prev && prev === last[last.length - 1]) last.push(el);
      else groups.push([el]);
    });
    groups.forEach(function (group) {
      var box = document.createElement("div");
      box.className = "code";
      var bar = document.createElement("div");
      bar.className = "code-bar";
      box.appendChild(bar);
      group.forEach(function (el, i) {
        var lang = el.getAttribute("data-lang");
        var label = el.getAttribute("data-label");
        var lname = LANG_NAMES[lang] || lang;
        if (group.length > 1) {
          var tab = document.createElement("button");
          tab.className = "code-tab" + (i === 0 ? " on" : "");
          tab.innerHTML = esc(label || lname) + (label && label !== lname ? '<span class="lng">' + esc(lname) + "</span>" : "");
          tab.addEventListener("click", function () {
            $$(".code-tab", bar).forEach(function (b, j) { b.classList.toggle("on", j === i); });
            $$(".code-pane", box).forEach(function (p, j) { p.classList.toggle("on", j === i); });
          });
          bar.appendChild(tab);
        } else {
          var lab = document.createElement("span");
          lab.className = "code-label";
          lab.innerHTML = label && label !== lname ? esc(label) + '<span class="lng">' + esc(lname) + "</span>" : esc(lname);
          bar.appendChild(lab);
        }
        var pane = document.createElement("div");
        pane.className = "code-pane" + (i === 0 ? " on" : "");
        var pre = el.querySelector("pre");
        var code = pre.querySelector("code");
        var plang = PRISM_ALIAS[lang] || lang;
        if (window.Prism && Prism.languages[plang]) {
          code.className = "language-" + plang;
          try { Prism.highlightElement(code); } catch (e) { /* ignore */ }
        }
        if (!noSetup && typeof setupHtml === "function") {
          var host = el.closest("[data-kits]");
          var kits = host ? host.getAttribute("data-kits").split(",").filter(Boolean) : [];
          var strip = setupHtml(lang, code.textContent, kits);
          if (strip) pane.insertAdjacentHTML("beforeend", strip);
        }
        pane.appendChild(pre);
        box.appendChild(pane);
      });
      var copy = document.createElement("button");
      copy.className = "copy-btn";
      copy.textContent = "Copy";
      copy.addEventListener("click", function () {
        var pane = $(".code-pane.on", box) || $(".code-pane", box);
        var text = pane.querySelector("pre code").textContent;
        copyText(text).then(function () {
          copy.textContent = "Copied"; copy.classList.add("ok");
          setTimeout(function () { copy.textContent = "Copy"; copy.classList.remove("ok"); }, 1400);
        });
      });
      bar.appendChild(copy);
      group[0].parentNode.insertBefore(box, group[0]);
      group.forEach(function (el) { el.remove(); });
    });
  }

  function copyText(text) {
    if (navigator.clipboard && window.isSecureContext) return navigator.clipboard.writeText(text);
    return new Promise(function (resolve) {
      var ta = document.createElement("textarea");
      ta.value = text; ta.style.position = "fixed"; ta.style.opacity = "0";
      document.body.appendChild(ta); ta.select();
      try { document.execCommand("copy"); } catch (e) { /* ignore */ }
      ta.remove(); resolve();
    });
  }

  // ---------- Mermaid ----------
  var mermaidReady = false;
  function initMermaid() {
    if (!window.mermaid) return;
    var dark = document.documentElement.getAttribute("data-theme") === "dark";
    mermaid.initialize({
      startOnLoad: false,
      securityLevel: "strict",
      theme: dark ? "dark" : "base",
      fontFamily: "Inter, ui-sans-serif, system-ui, sans-serif",
      themeVariables: dark ? { fontSize: "14px" } : {
        fontSize: "14px", primaryColor: "#eef0ff", primaryBorderColor: "#6366f1", primaryTextColor: "#1b2033",
        lineColor: "#7c83a6", secondaryColor: "#fdf2f8", tertiaryColor: "#f0fdf4", clusterBkg: "#f7f8fb", clusterBorder: "#cfd4e2"
      },
      flowchart: { curve: "basis", htmlLabels: true },
      sequence: { mirrorActors: false }
    });
    mermaidReady = true;
  }
  var diagramSeq = 0;
  var renderQueue = Promise.resolve();
  function renderDiagrams(root) {
    if (!window.mermaid) {
      $$(".diagram", root).forEach(function (d) { d.classList.add("error"); d.textContent = d.getAttribute("data-src"); });
      return;
    }
    if (!mermaidReady) initMermaid();
    var nodes = $$(".diagram", root);
    // Render sequentially through one global queue; mermaid does not like concurrent renders.
    nodes.forEach(function (d) {
      renderQueue = renderQueue.then(function () {
        if (!d.isConnected) return;
        var id = "mmd-" + (++diagramSeq);
        return mermaid.render(id, d.getAttribute("data-src")).then(function (res) {
          d.innerHTML = res.svg;
          try { enhanceDiagram(d); } catch (e) { console.warn('diagram animation skipped', e); }
        }).catch(function (err) {
          d.classList.add("error");
          d.textContent = d.getAttribute("data-src") + "\n\n(diagram error: " + (err && err.message ? err.message : err) + ")";
          var stray = document.getElementById("d" + id); if (stray) stray.remove();
        });
      });
    });
  }

  // ---------- Animated, 3D-styled diagrams ----------
  // One light starts at each entry point of a flow and travels edge by edge to the end.
  // At a fork the light splits and each branch gets its own colour; where paths merge the
  // light returns to the original colour. Sequence diagrams play message by message.
  // Driven by requestAnimationFrame (no SMIL), so it behaves the same in Safari, Chrome and Edge.
  var SVGNS = "http://www.w3.org/2000/svg";
  var reduceMotion = window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  var animPref = localStorage.getItem("snippetlib-anim");
  var animOn = animPref ? animPref === "on" : !reduceMotion;
  var animUid = 0;
  var BRANCH_COLORS = ["#f59e0b", "#10b981", "#ec4899", "#06b6d4", "#ef4444", "#84cc16", "#f97316", "#8b5cf6"];
  var FX = { list: [], raf: 0, last: 0 };
  var SPEED = 170;          // svg units per second
  var RESTART_DELAY = 1.1;  // seconds between runs

  function svgEl(tag, attrs) {
    var el = document.createElementNS(SVGNS, tag);
    for (var k in attrs) el.setAttribute(k, attrs[k]);
    return el;
  }
  function baseColor() {
    return document.documentElement.getAttribute("data-theme") === "dark" ? "#a5b4fc" : "#6366f1";
  }
  function toRoot(svg, el) {
    var a = svg.getScreenCTM(), b = el.getScreenCTM();
    return a && b ? a.inverse().multiply(b) : null;
  }
  function pt(svg, x, y, m) {
    var p = svg.createSVGPoint(); p.x = x; p.y = y;
    return m ? p.matrixTransform(m) : p;
  }

  function collectNodes(svg) {
    return $$("g.node, g.classGroup", svg).filter(function (n) { return !n.closest(".cluster-label"); }).map(function (n) {
      var bb = n.getBBox(), m = toRoot(svg, n);
      var a = pt(svg, bb.x, bb.y, m), c = pt(svg, bb.x + bb.width, bb.y + bb.height, m);
      return { el: n, x1: Math.min(a.x, c.x), y1: Math.min(a.y, c.y), x2: Math.max(a.x, c.x), y2: Math.max(a.y, c.y),
               cx: (a.x + c.x) / 2, cy: (a.y + c.y) / 2 };
    });
  }
  function nearestNode(nodes, p) {
    var best = -1, bd = Infinity;
    nodes.forEach(function (n, i) {
      var dx = Math.max(n.x1 - p.x, 0, p.x - n.x2), dy = Math.max(n.y1 - p.y, 0, p.y - n.y2);
      var d = dx * dx + dy * dy;
      if (d < bd) { bd = d; best = i; }
    });
    return best;
  }

  function buildModel(svg) {
    var role = svg.getAttribute("aria-roledescription") || "";
    var isSeq = /sequence/i.test(role);
    var paths = [];
    if (isSeq) {
      $$("line[class*='messageLine'], path[class*='messageLine']", svg).forEach(function (l) {
        var p = l;
        if (l.tagName.toLowerCase() === "line") {
          p = svgEl("path", { d: "M" + l.getAttribute("x1") + "," + l.getAttribute("y1") + " L" + l.getAttribute("x2") + "," + l.getAttribute("y2"), fill: "none", stroke: "none" });
          l.parentNode.insertBefore(p, l.nextSibling);
        }
        paths.push(p);
      });
      paths.sort(function (a, b) { return a.getBBox().y - b.getBBox().y; });   // top-to-bottom = time order
    } else {
      var seen = new Set();
      $$("path.flowchart-link, .edgePaths path, path.relation, path.transition", svg).forEach(function (p) {
        if (seen.has(p) || p.closest("defs, marker") || !p.getAttribute("d")) return;
        seen.add(p); paths.push(p);
      });
    }
    var edges = [];
    paths.forEach(function (p) {
      var len = 0;
      try { len = p.getTotalLength(); } catch (e) { return; }
      if (!len || len < 6) return;
      edges.push({ path: p, len: len, m: toRoot(svg, p), glow: 0, color: baseColor() });
    });
    var model = { svg: svg, seq: isSeq, edges: edges, out: {}, indeg: {}, roots: [], nodes: [] };
    if (isSeq || !edges.length) return model;

    var nodes = collectNodes(svg);
    model.nodes = nodes;
    if (!nodes.length) { model.seq = true; return model; }   // unknown diagram type: play edges in order
    edges.forEach(function (e, i) {
      var a = pt(svg, 0, 0), b;
      var s = e.path.getPointAtLength(0), t = e.path.getPointAtLength(e.len);
      a = pt(svg, s.x, s.y, e.m); b = pt(svg, t.x, t.y, e.m);
      e.from = nearestNode(nodes, a); e.to = nearestNode(nodes, b);
      (model.out[e.from] = model.out[e.from] || []).push(i);
      model.indeg[e.to] = (model.indeg[e.to] || 0) + 1;
    });
    var outs = Object.keys(model.out).map(Number);
    model.roots = outs.filter(function (n) { return !model.indeg[n]; });
    if (!model.roots.length) model.roots = [edges[0].from];
    return model;
  }

  function makeLight(fx, color) {
    var g = svgEl("g", { "class": "fx-light" });
    var parts = [];
    [[2.0, 0.25], [2.6, 0.45], [3.2, 0.7]].forEach(function (t) {
      var c = svgEl("circle", { r: t[0], opacity: t[1], fill: color });
      g.appendChild(c); parts.push(c);
    });
    var halo = svgEl("circle", { r: 8, fill: color, opacity: 0.8, filter: "url(#" + fx.uid + "-glow)" });
    var core = svgEl("circle", { r: 3.6, fill: "#fff" });
    g.appendChild(halo); g.appendChild(core);
    fx.layer.appendChild(g);
    return { g: g, tail: parts, halo: halo, core: core, color: color };
  }
  function setLightColor(light, color) {
    light.color = color;
    light.tail.forEach(function (c) { c.setAttribute("fill", color); });
    light.halo.setAttribute("fill", color);
  }
  function placeLight(fx, light, edge, dist) {
    var offsets = [24, 16, 8];
    light.tail.forEach(function (c, i) {
      var p = edge.path.getPointAtLength(Math.max(0, dist - offsets[i]));
      var q = pt(fx.svg, p.x, p.y, edge.m);
      c.setAttribute("cx", q.x); c.setAttribute("cy", q.y);
    });
    var p = edge.path.getPointAtLength(Math.min(dist, edge.len));
    var q = pt(fx.svg, p.x, p.y, edge.m);
    [light.halo, light.core].forEach(function (c) { c.setAttribute("cx", q.x); c.setAttribute("cy", q.y); });
  }
  function ping(fx, node, color) {
    if (!node) return;
    var r = svgEl("circle", { cx: node.cx, cy: node.cy, r: Math.max(12, Math.min(40, (node.x2 - node.x1) / 2)),
                               "class": "fx-ping", stroke: color });
    fx.layer.appendChild(r);
    setTimeout(function () { r.remove(); }, 800);
  }

  function startRun(fx) {
    fx.tokens = []; fx.visited = new Set(); fx.branch = 0; fx.wait = 0;
    var base = baseColor();
    if (fx.model.seq) {
      if (fx.model.edges.length) fx.tokens.push({ edge: 0, dist: 0, light: makeLight(fx, base) });
      return;
    }
    fx.model.roots.forEach(function (r) {
      fx.visited.add(r);
      ping(fx, fx.model.nodes[r], base);
      (fx.model.out[r] || []).forEach(function (ei, k, arr) {
        var color = arr.length > 1 ? BRANCH_COLORS[fx.branch++ % BRANCH_COLORS.length] : base;
        fx.tokens.push({ edge: ei, dist: 0, light: makeLight(fx, color) });
      });
    });
  }

  function arrive(fx, tok, spawned) {
    var model = fx.model, base = baseColor();
    if (model.seq) {
      if (tok.edge + 1 < model.edges.length) { tok.edge++; tok.dist = 0; spawned.push(tok); }
      else tok.light.g.remove();
      return;
    }
    var node = model.edges[tok.edge].to;
    if (fx.visited.has(node)) { tok.light.g.remove(); return; }     // merged into a light already here
    fx.visited.add(node);
    var color = (model.indeg[node] || 0) > 1 ? base : tok.light.color;   // merge point: back to original
    ping(fx, model.nodes[node], color);
    var outs = model.out[node] || [];
    if (!outs.length) { tok.light.g.remove(); return; }
    if (outs.length === 1) {
      setLightColor(tok.light, color);
      tok.edge = outs[0]; tok.dist = 0; spawned.push(tok);
      return;
    }
    tok.light.g.remove();
    outs.forEach(function (ei) {                                     // fork: one colour per branch
      spawned.push({ edge: ei, dist: 0, light: makeLight(fx, BRANCH_COLORS[fx.branch++ % BRANCH_COLORS.length]) });
    });
  }

  function stepFx(fx, dt) {
    var model = fx.model;
    model.edges.forEach(function (e) {
      if (e.glow > 0) {
        e.glow = Math.max(0, e.glow - dt * 0.9);
        e.overlay.style.opacity = e.glow.toFixed(3);
      }
    });
    if (!fx.tokens.length) {
      fx.wait += dt;
      if (fx.wait >= RESTART_DELAY) startRun(fx);
      return;
    }
    var next = [];
    fx.tokens.forEach(function (tok) {
      var e = model.edges[tok.edge];
      tok.dist += SPEED * dt;
      e.glow = 1; e.overlay.style.opacity = "1"; e.overlay.style.stroke = tok.light.color;
      if (tok.dist >= e.len) {
        placeLight(fx, tok.light, e, e.len);
        arrive(fx, tok, next);
      } else {
        placeLight(fx, tok.light, e, tok.dist);
        next.push(tok);
      }
    });
    fx.tokens = next;
  }

  function fxLoop(ts) {
    var dt = FX.last ? Math.min(0.05, (ts - FX.last) / 1000) : 0;
    FX.last = ts;
    FX.list = FX.list.filter(function (fx) { return fx.container.isConnected; });
    FX.list.forEach(function (fx) {
      if (animOn && fx.visible) stepFx(fx, dt);
    });
    FX.raf = FX.list.length ? requestAnimationFrame(fxLoop) : 0;
    if (!FX.raf) FX.last = 0;
  }
  function ensureLoop() { if (!FX.raf) FX.raf = requestAnimationFrame(fxLoop); }

  function enhanceDiagram(container) {
    var svg = container.querySelector("svg");
    if (!svg) return;
    var uid = "fx" + (++animUid);
    svg.classList.add("fx");

    var defs = svg.querySelector("defs") || svg.insertBefore(svgEl("defs", {}), svg.firstChild);
    var glow = svgEl("filter", { id: uid + "-glow", x: "-200%", y: "-200%", width: "500%", height: "500%" });
    glow.appendChild(svgEl("feGaussianBlur", { stdDeviation: "3.4", result: "b" }));
    var merge = svgEl("feMerge", {});
    merge.appendChild(svgEl("feMergeNode", { in: "b" }));
    merge.appendChild(svgEl("feMergeNode", { in: "SourceGraphic" }));
    glow.appendChild(merge);
    defs.appendChild(glow);
    var dark = document.documentElement.getAttribute("data-theme") === "dark";
    var grad = svgEl("linearGradient", { id: uid + "-node", x1: "0", y1: "0", x2: "0.35", y2: "1" });
    grad.appendChild(svgEl("stop", { offset: "0", "stop-color": dark ? "#2a3260" : "#ffffff" }));
    grad.appendChild(svgEl("stop", { offset: "1", "stop-color": dark ? "#151a33" : "#e3e6ff" }));
    defs.appendChild(grad);
    $$(".node rect, .node polygon, .node circle, .node ellipse, .node path, rect.actor, .classGroup rect", svg)
      .forEach(function (shape) {
        if (shape.closest(".cluster")) return;
        shape.style.setProperty("fill", "url(#" + uid + "-node)", "important");
        shape.classList.add("fx-node");
      });

    var model = buildModel(svg);
    var layer = svgEl("g", { "class": "fx-layer" });
    svg.appendChild(layer);
    model.edges.forEach(function (e) {
      var ov = svgEl("path", { d: e.path.getAttribute("d"), "class": "fx-trail" });
      if (e.m) ov.setAttribute("transform", "matrix(" + [e.m.a, e.m.b, e.m.c, e.m.d, e.m.e, e.m.f].join(",") + ")");
      ov.style.opacity = "0";
      layer.appendChild(ov);
      e.overlay = ov;
    });
    var fx = { container: container, svg: svg, uid: uid, layer: layer, model: model, tokens: [], visible: true, wait: RESTART_DELAY };
    if (model.edges.length) { FX.list.push(fx); ensureLoop(); }

    var btn = document.createElement("button");
    btn.className = "fx-toggle";
    btn.type = "button";
    container.appendChild(btn);
    function sync() {
      container.classList.toggle("fx-paused", !animOn);
      btn.textContent = animOn ? "❚❚ Pause flow" : "▶ Animate flow";
    }
    btn.addEventListener("click", function () {
      animOn = !animOn;
      localStorage.setItem("snippetlib-anim", animOn ? "on" : "off");
      $$(".diagram").forEach(function (d) { if (d._fxSync) d._fxSync(); });
      if (animOn) ensureLoop();
    });
    container._fxSync = sync;
    sync();
    if (!model.edges.length) btn.style.display = "none";

    if ("IntersectionObserver" in window) {
      new IntersectionObserver(function (items) {
        items.forEach(function (it) { fx.visible = it.isIntersecting; });
      }, { rootMargin: "80px" }).observe(container);
    }

    var stage = document.createElement("div");
    stage.className = "fx-stage";
    svg.parentNode.insertBefore(stage, svg);
    stage.appendChild(svg);
    container.addEventListener("mousemove", function (ev) {
      var r = container.getBoundingClientRect();
      var x = (ev.clientX - r.left) / r.width - 0.5, y = (ev.clientY - r.top) / r.height - 0.5;
      stage.style.transform = "rotateX(" + (-y * 5).toFixed(2) + "deg) rotateY(" + (x * 7).toFixed(2) + "deg)";
    });
    container.addEventListener("mouseleave", function () { stage.style.transform = ""; });
  }

  // ---------- Starter templates + "Before you run" notes ----------
  var KITS = (window.SNIPPET_DATA && window.SNIPPET_DATA.templates) || {};

  function kitFilesMd(kit) {
    return kit.files.map(function (f) {
      var fence = f.content.indexOf("```") >= 0 ? "~~~~" : "```";
      return fence + (f.lang || "text") + " " + f.path + "\n" + f.content.replace(/\n$/, "") + "\n" + fence;
    }).join("\n");
  }
  function starterHtml(id, secKey, open) {
    var kit = KITS[id];
    if (!kit) return "";
    return '<details class="starter" data-kit="' + esc(id) + '" data-sec="' + esc(secKey) + '"' + (open ? " open" : "") + ">" +
      '<summary><span class="starter-icon">▶</span><span class="starter-text"><b>Starter template: ' + esc(kit.title) + "</b>" +
      "<small>" + esc(kit.summary) + " Paste this section's snippets into the marked spot and run.</small></span>" +
      '<a class="starter-dl" href="templates/' + esc(id) + '.zip" download onclick="event.stopPropagation()">Download .zip</a></summary>' +
      '<div class="starter-body"></div></details>';
  }
  function wireStarters(root) {
    $$("details.starter", root).forEach(function (d) {
      function fill() {
        if (d._filled || !d.open) return;
        d._filled = true;
        var kit = KITS[d.getAttribute("data-kit")];
        var body = $(".starter-body", d);
        body.innerHTML = '<div class="md">' + md(kit.run) + "</div>" +
          '<div class="starter-files-title">Files in this template <span>(' + kit.files.length + ")</span></div>" +
          '<div class="md starter-files">' + md(kitFilesMd(kit)) + "</div>" +
          '<p class="starter-foot">Folder on disk: <code>templates/' + esc(d.getAttribute("data-kit")) + "/</code> next to index.html.</p>";
        enhanceCode(body, true);
      }
      d.addEventListener("toggle", fill);
      fill();
    });
  }

  var PY_STD = {};
  ("abc argparse array ast asyncio base64 bisect builtins calendar cmath collections concurrent contextlib contextvars copy csv ctypes " +
   "dataclasses datetime decimal difflib email enum errno fnmatch fractions functools gc getpass glob gzip hashlib heapq hmac html http " +
   "importlib inspect io ipaddress itertools json logging math mimetypes multiprocessing numbers operator os pathlib pickle platform pprint " +
   "queue random re secrets select shlex shutil signal socket sqlite3 ssl stat statistics string struct subprocess sys tempfile textwrap " +
   "threading time timeit tomllib traceback types typing unicodedata unittest urllib uuid warnings weakref xml zipfile zlib __future__")
    .split(" ").forEach(function (m) { PY_STD[m] = 1; });
  var PY_LOCAL = { helpers: 1, fakes: 1, toolkit: 1, myapp: 1, ado: 1, src: 1, app: 1, tests: 1 };
  var PIP = [
    ["azure.identity", "azure-identity"], ["azure.storage.blob", "azure-storage-blob"], ["azure.keyvault.secrets", "azure-keyvault-secrets"],
    ["azure.ai.projects", "azure-ai-projects"], ["azure.ai.agents", "azure-ai-agents"], ["azure.ai.evaluation.red_team", "azure-ai-evaluation[redteam]"],
    ["azure.ai.evaluation", "azure-ai-evaluation"], ["azure.ai.inference", "azure-ai-inference"], ["azure.ai.contentsafety", "azure-ai-contentsafety"],
    ["azure.ai.documentintelligence", "azure-ai-documentintelligence"], ["azure.search.documents", "azure-search-documents"],
    ["azure.monitor.opentelemetry", "azure-monitor-opentelemetry"], ["azure.appconfiguration.provider", "azure-appconfiguration-provider"],
    ["azure.cosmos", "azure-cosmos"], ["azure.servicebus", "azure-servicebus"], ["azure.functions", "azure-functions"],
    ["azure.mgmt.resource", "azure-mgmt-resource"], ["azure.mgmt.compute", "azure-mgmt-compute"], ["azure.mgmt.monitor", "azure-mgmt-monitor"],
    ["azure.devops", "azure-devops"], ["yaml", "pyyaml"], ["dotenv", "python-dotenv"], ["pydantic_settings", "pydantic-settings"],
    ["langchain_openai", "langchain-openai"], ["langchain_core", "langchain-core"], ["langchain_community", "langchain-community"],
    ["langchain_text_splitters", "langchain-text-splitters"], ["langgraph.checkpoint.sqlite", "langgraph-checkpoint-sqlite"],
    ["langgraph.checkpoint.postgres", "langgraph-checkpoint-postgres"], ["autogen_agentchat", "autogen-agentchat"],
    ["autogen_ext", "autogen-ext[openai,azure]"], ["agent_framework", "agent-framework"], ["presidio_analyzer", "presidio-analyzer"],
    ["presidio_anonymizer", "presidio-anonymizer"], ["opentelemetry.sdk", "opentelemetry-sdk"], ["opentelemetry.exporter.otlp", "opentelemetry-exporter-otlp"],
    ["opentelemetry.instrumentation.openai", "opentelemetry-instrumentation-openai-v2"], ["opentelemetry", "opentelemetry-api"],
    ["msgraph", "msgraph-sdk"], ["crewai_tools", "crewai-tools"], ["sklearn", "scikit-learn"], ["PIL", "pillow"], ["bs4", "beautifulsoup4"],
    ["mcp", "mcp[cli]"], ["featuremanagement", "featuremanagement"], ["kubernetes", "kubernetes"]
  ];
  var KIT_HELPERS = {
    "llm-python": ["client", "aclient", "aoai", "chat", "llm", "raw_llm", "ask", "ask_sync", "embed", "cosine", "MODEL", "EMBED_MODEL", "tool", "REGISTRY", "setup_tracing",
                   "k8s", "ado_client", "runbooks", "feedback_store", "known_namespaces", "get_run_logs", "search_logs", "get_timeline", "audit_log", "log_event", "notify_teams"],
    "langchain-python": ["llm", "model", "embeddings", "get_aks_version", "list_upgrades", "search_docs", "scale_deployment", "get_run_logs", "ls", "create_agent", "StateGraph", "tool"],
    "foundry-python": ["project", "credential", "MODEL"],
    "autogen-python": ["model", "model_client"],
    "crewai-python": ["llm"],
    "ado-rest-api": ["ado", "headers", "session", "ORG", "PROJECT", "ORG_URL"],
    "python-azure": ["credential", "STORAGE_URL", "VAULT_URL"]
  };
  var KIT_PS_HELPERS = { "ado-rest-api": ["$Headers", "$OrgUrl", "$Org", "$Project"] };
  var TOOLS = {
    az: "Azure CLI", kubectl: "kubectl", helm: "Helm 3", docker: "Docker", terraform: "Terraform", kind: "kind", dotnet: ".NET SDK",
    func: "Azure Functions Core Tools", pwsh: "PowerShell 7", git: "git", jq: "jq", kustomize: "kustomize", locust: "locust", uv: "uv",
    npx: "Node.js (npx)", gh: "GitHub CLI", python: "Python 3.11+", pip: "pip", curl: "curl", streamlit: "streamlit", pytest: "pytest", langgraph: "LangGraph CLI"
  };
  var CS_PKG = [
    [/\bAzure\.Identity\b|DefaultAzureCredential|AzureCliCredential|ManagedIdentityCredential/, "Azure.Identity"],
    [/\bAzure\.AI\.OpenAI\b|AzureOpenAIClient|\bOpenAI\.Chat\b/, "Azure.AI.OpenAI"],
    [/\bAzure\.Storage\.Blobs\b|BlobServiceClient|BlobContainerClient/, "Azure.Storage.Blobs"],
    [/\bAzure\.Security\.KeyVault\.Secrets\b|\bSecretClient\b/, "Azure.Security.KeyVault.Secrets"],
    [/\bMicrosoft\.SemanticKernel\.Agents\b|ChatCompletionAgent/, "Microsoft.SemanticKernel.Agents.Core"],
    [/\bMicrosoft\.SemanticKernel\b|\bKernel\.CreateBuilder\b/, "Microsoft.SemanticKernel"],
    [/\bMicrosoft\.Agents\.AI\b|\bAIAgent\b/, "Microsoft.Agents.AI.OpenAI --prerelease"],
    [/AddStandardResilienceHandler|Microsoft\.Extensions\.Http\.Resilience/, "Microsoft.Extensions.Http.Resilience"],
    [/\bHost\.CreateApplicationBuilder\b|Microsoft\.Extensions\.Hosting\b/, "Microsoft.Extensions.Hosting"],
    [/\bNSubstitute\b|Substitute\.For/, "NSubstitute"],
    [/\bAddOpenApi\b|\bMapOpenApi\b/, "Microsoft.AspNetCore.OpenApi"],
    [/\busing Xunit\b|\[Fact\]|\[Theory\]/, "xunit"],
    [/\bPolly\b/, "Polly"], [/\bBenchmarkDotNet\b|\[Benchmark\]/, "BenchmarkDotNet"]
  ];
  var CS_USING = [
    [/DefaultAzureCredential|AzureCliCredential|ManagedIdentityCredential/, "Azure.Identity"], [/AzureOpenAIClient/, "Azure.AI.OpenAI"],
    [/\bChatClient\b|\bChatMessage\b|UserChatMessage|SystemChatMessage/, "OpenAI.Chat"], [/BlobServiceClient|BlobContainerClient/, "Azure.Storage.Blobs"],
    [/\bSecretClient\b/, "Azure.Security.KeyVault.Secrets"], [/\bChannel\.|\bChannel</, "System.Threading.Channels"],
    [/GetFromJsonAsync|PostAsJsonAsync|ReadFromJsonAsync/, "System.Net.Http.Json"],
    [/JsonSerializer|JsonSerializerOptions/, "System.Text.Json"], [/\[JsonPropertyName|JsonStringEnumConverter/, "System.Text.Json.Serialization"],
    [/\bStopwatch\b|\bActivitySource\b/, "System.Diagnostics"], [/ConcurrentDictionary|ConcurrentQueue|ConcurrentBag/, "System.Collections.Concurrent"],
    [/\bRegex\b/, "System.Text.RegularExpressions"], [/\bIOptions</, "Microsoft.Extensions.Options"], [/\bILogger</, "Microsoft.Extensions.Logging"],
    [/\bKernel\b/, "Microsoft.SemanticKernel"], [/\bBindingFlags\b|GetCustomAttribute/, "System.Reflection"], [/\[Description\(/, "System.ComponentModel"]
  ];
  var PY_IMPLIED = [
    [/\bjson\.\w/, "import json"], [/\bos\.(environ|getenv|path)/, "import os"], [/\bre\.(compile|match|search|sub|findall|split)\(/, "import re"],
    [/\btime\.(time|sleep|perf_counter)\(/, "import time"], [/\basyncio\.\w/, "import asyncio"], [/\bnp\.\w/, "import numpy as np"],
    [/\bPath\(/, "from pathlib import Path"], [/@dataclass\b/, "from dataclasses import dataclass"], [/\bLiteral\[/, "from typing import Literal"],
    [/\bBaseModel\)/, "from pydantic import BaseModel"], [/\bField\(/, "from pydantic import Field"]
  ];

  function pipName(mod) {
    for (var i = 0; i < PIP.length; i++) {
      if (mod === PIP[i][0] || mod.indexOf(PIP[i][0] + ".") === 0) return PIP[i][1];
    }
    var top = mod.split(".")[0];
    return top.replace(/_/g, "-");
  }
  function definedInPy(code, name) {
    var n = name.replace(/\$/g, "\\$");
    return new RegExp("def\\s+\\w+\\([^)]*\\b" + n + "\\b|lambda[^:\\n]*\\b" + n + "\\b|(^|\\n)\\s*(async\\s+)?(def|class)\\s+" + n + "\\b|(^|\\n)\\s*" + n + "\\s*(:[^=\\n]*)?=(?!=)|import[^\\n]*\\b" + n + "\\b|\\bfor\\s+" + n + "\\b|\\bas\\s+" + n + "\\b|(^|\\n)\\s*" + n + "\\s*,[^\\n]*=").test(code);
  }
  function usesName(code, name) {
    var stripped = code.replace(/#.*$/gm, "").replace(/(["'])(?:\\.|(?!\1).)*\1/g, '""');
    if (/^[A-Z_]+$/.test(name) || name === "client" || name === "aclient" || name === "aoai" || name === "session" || name === "project" ||
        name === "credential" || name === "embeddings" || name === "model" || name === "model_client" || name === "REGISTRY" ||
        name === "ls" || name === "get_aks_version" || name === "list_upgrades" || name === "search_docs" || name === "scale_deployment" ||
        name === "k8s" || name === "ado_client" || name === "runbooks" || name === "feedback_store")
      return new RegExp("(^|[^.\\w])" + name + "\\b(?!\\s*=[^=])").test(stripped);
    if (name === "tool") return /(^|\n)\s*@tool\b/.test(stripped);
    return new RegExp("(^|[^.\\w])" + name + "\\(").test(stripped);
  }
  function kitReqs(kits) {
    var have = {};
    kits.forEach(function (k) { (KITS[k] && KITS[k].requirements || []).forEach(function (r) { have[r] = 1; }); });
    return have;
  }

  function analyzeSnippet(lang, code, kits) {
    var out = { install: [], imports: [], tools: [], helpers: [], notes: [], included: [] };
    var kit = kits[0];
    if (lang === "python") {
      var mods = {}, m, re1 = /^\s*(?:from\s+([\w.]+)\s+import|import\s+([\w.]+(?:\s*,\s*[\w.]+)*))/gm;
      while ((m = re1.exec(code))) {
        (m[1] ? [m[1]] : m[2].split(",")).forEach(function (x) { x = x.trim().split(" ")[0]; if (x && x[0] !== ".") mods[x] = 1; });
      }
      var pkgs = {};
      Object.keys(mods).forEach(function (mod) {
        var top = mod.split(".")[0];
        if (PY_STD[top] || PY_LOCAL[top]) return;
        pkgs[pipName(mod)] = 1;
      });
      var pipRe = /#\s*pip install ([^\n;&]+)/g;
      var bases = {};
      Object.keys(pkgs).forEach(function (p) { bases[p.split("[")[0].toLowerCase()] = 1; });
      while ((m = pipRe.exec(code))) m[1].trim().split(/\s+/).forEach(function (p) {
        p = p.replace(/^["']|["']$/g, "");
        var b = p.split(/[\[<>=]/)[0].toLowerCase();
        if (p && p[0] !== "-" && !bases[b]) { pkgs[p] = 1; bases[b] = 1; }
      });
      var have = kitReqs(kits);
      if (have["opentelemetry-sdk"]) have["opentelemetry-api"] = 1;
      if (have["langchain"]) have["langchain-core"] = have["langchain-core"] || 1;
      Object.keys(pkgs).forEach(function (p) {
        var base = p.split("[")[0].toLowerCase();
        if (have[base]) out.included.push(p); else out.install.push(p);
      });
      PY_IMPLIED.forEach(function (r) {
        var modName = r[1].replace(/^(from|import) /, "").split(" ")[0];
        if (r[0].test(code) && !new RegExp("^\\s*(import|from)\\s+" + modName.replace(".", "\\.") + "\\b", "m").test(code)) out.imports.push(r[1]);
      });
      kits.forEach(function (k) {
        (KIT_HELPERS[k] || []).forEach(function (h) {
          if (out.helpers.indexOf(h) < 0 && usesName(code, h) && !definedInPy(code, h)) out.helpers.push(h);
        });
      });
      if (/^\s*async def main\b/m.test(code) && !/asyncio\.run\(/.test(code)) out.notes.push("Ends without a call: add <code>asyncio.run(main())</code> at the bottom.");
      if (/\buvicorn\b|FastAPI\(\)/.test(code)) out.notes.push("Web app: run with <code>uvicorn main:app --reload</code> instead of <code>python main.py</code>.");
      if (/\bstreamlit\b/.test(code)) out.notes.push("Run with <code>streamlit run main.py</code>.");
      if (/\blocust\b/.test(code)) out.notes.push("Run with the <code>locust</code> command shown in the snippet.");
    } else if (lang === "csharp") {
      var usings = (code.match(/^using\s+[\w.]+;/gm) || []).map(function (u) { return u.replace(/^using\s+|;$/g, ""); });
      var implied = [];
      CS_USING.forEach(function (r) { if (r[0].test(code) && usings.indexOf(r[1]) < 0 && implied.indexOf(r[1]) < 0) implied.push(r[1]); });
      out.imports = usings.concat(implied).map(function (u) { return "using " + u + ";"; });
      var webBuiltIn = kits.indexOf("csharp-webapi") >= 0;
      var kitPk = { "csharp-webapi": ["Azure.Identity", "Azure.Storage.Blobs", "Azure.Security.KeyVault.Secrets", "Microsoft.Extensions.Http.Resilience", "Microsoft.Extensions.Hosting", "Microsoft.AspNetCore.OpenApi"],
                    "csharp-xunit": ["xunit", "NSubstitute"],
                    "agent-framework": ["Azure.Identity", "Azure.AI.OpenAI", "Microsoft.SemanticKernel", "Microsoft.SemanticKernel.Agents.Core", "Microsoft.Agents.AI.OpenAI --prerelease"] };
      var inKit = [];
      kits.forEach(function (k) { inKit = inKit.concat(kitPk[k] || []); });
      if (/WebApplication\.CreateBuilder|Host\.CreateApplicationBuilder/.test(code))
        out.notes.push("This is a complete <code>Program.cs</code>: replace the template's <code>Program.cs</code> with it, and put its types in <code>Snippet.cs</code>.");
      CS_PKG.forEach(function (r) {
        if (!r[0].test(code)) return;
        if (r[1] === "Microsoft.Extensions.Hosting" && webBuiltIn) return;
        if (inKit.indexOf(r[1]) >= 0) out.included.push(r[1]); else if (out.install.indexOf(r[1]) < 0) out.install.push(r[1]);
      });
    } else if (lang === "powershell") {
      if (/\b\w+-Az[A-Z]\w+/.test(code)) {
        out.install.push("Az");
        if (/Search-AzGraph/.test(code)) out.install.push("Az.ResourceGraph");
        out.notes.push("Sign in first with <code>Connect-AzAccount</code> (the PowerShell template does this for you).");
      }
      if (/(^|\s)az\s+\w/m.test(code)) out.tools.push("Azure CLI");
      (KIT_PS_HELPERS[kit] || []).forEach(function (h) {
        var esc_ = h.replace("$", "\\$");
        if (new RegExp(esc_ + "\\b", "i").test(code) && !new RegExp(esc_ + "\\s*=[^=]", "i").test(code)) out.helpers.push(h);
      });
    } else if (lang === "bash") {
      var seen = {};
      code.split("\n").forEach(function (line) {
        line.replace(/#.*$/, "").split(/&&|\|\||\||;|\$\(/).forEach(function (part) {
          var w = part.trim().replace(/^(sudo|export\s+\w+=\S+)\s+/, "").split(/\s+/)[0];
          if (TOOLS[w] && !seen[w]) { seen[w] = 1; out.tools.push(TOOLS[w]); }
        });
      });
      if (/\baz\s+(devops|pipelines|repos|boards|artifacts)\b/.test(code)) out.notes.push("Needs the Azure DevOps CLI extension: <code>az extension add --name azure-devops</code>.");
      if (/\baz\s+ml\b/.test(code)) out.notes.push("Needs the ML extension: <code>az extension add --name ml</code>.");
      if (/\baz\s+/.test(code)) out.notes.push("Sign in first with <code>az login</code>.");
      if (/^\s*export\s+\w+=/m.test(code)) out.notes.push("Sets environment variables: run in the same terminal before your program, or put them in <code>.env</code>.");
      if (!out.tools.length && !out.notes.length) out.notes.push("Shell commands: run in a terminal (macOS/Linux, or WSL / Git Bash on Windows).");
    } else if (lang === "hcl") {
      out.tools.push("Terraform 1.6+", "Azure CLI (az login)");
      var prov = ["azurerm"];
      if (/"azapi_/.test(code)) prov.push("azapi");
      if (/"random_/.test(code)) prov.push("random");
      if (/"azuread_/.test(code)) prov.push("azuread");
      out.notes.push("Providers: " + prov.join(", ") + ". Run <code>terraform init</code>, <code>terraform plan</code>, <code>terraform apply</code>.");
      var dup = [];
      ["app", "env", "location", "subscription_id"].forEach(function (v) { if (new RegExp('variable\\s+"' + v + '"').test(code)) dup.push('variable "' + v + '"'); });
      if (/^\s*locals\s*\{[^}]*\btags\s*=/m.test(code)) dup.push("locals tags");
      if (/resource\s+"azurerm_resource_group"\s+"app"/.test(code)) dup.push('azurerm_resource_group "app"');
      if (/^\s*provider\s+"azurerm"/m.test(code)) dup.push('provider "azurerm"');
      if (dup.length) out.notes.push("Declares " + dup.map(function (d) { return "<code>" + esc(d) + "</code>"; }).join(", ") + " itself: delete the template's copy before pasting.");
    } else if (lang === "yaml") {
      if (/^\s*apiVersion:/m.test(code) && /^\s*kind:/m.test(code)) {
        out.tools.push("kubectl", "a cluster (kind or AKS)");
        out.notes.push("Apply with <code>kubectl apply -f snippet.yaml</code> or paste into the playground's <code>snippet.yaml</code>.");
        if (/kind:\s*Ingress\b/.test(code)) out.notes.push("Needs an ingress controller (ingress-nginx).");
        if (/kind:\s*HorizontalPodAutoscaler/.test(code)) out.notes.push("Needs metrics-server installed in the cluster.");
        if (/kind:\s*(ScaledObject|TriggerAuthentication)/.test(code)) out.notes.push("Needs KEDA installed (Helm chart kedacore/keda).");
        if (/kind:\s*(ServiceMonitor|PrometheusRule|PodMonitor)/.test(code)) out.notes.push("Needs the Prometheus Operator (kube-prometheus-stack).");
        if (/kind:\s*SecretProviderClass/.test(code)) out.notes.push("Needs the Secrets Store CSI driver + Azure Key Vault provider (AKS add-on).");
        if (/kind:\s*Kustomization/.test(code)) out.notes.push("Run with <code>kubectl apply -k .</code>.");
      } else if (/^\s*(steps|stages|jobs|trigger|pool|extends|resources|parameters|variables):/m.test(code) || /-\s*task:/.test(code)) {
        out.tools.push("Azure Pipelines");
        var tasks = {};
        (code.match(/task:\s*[\w.-]+@\d+/g) || []).forEach(function (t) { tasks[t.replace(/task:\s*/, "")] = 1; });
        if (Object.keys(tasks).length) out.notes.push("Built-in tasks used: " + Object.keys(tasks).map(function (t) { return "<code>" + esc(t) + "</code>"; }).join(", ") + ".");
        out.notes.push("Commit as <code>azure-pipelines.yml</code> (or a template file it references) and create a pipeline from it.");
      } else if (/^\s*services:/m.test(code)) {
        out.tools.push("Docker Compose v2"); out.notes.push("Run with <code>docker compose up --build</code>.");
      } else if (/^\s*(replicaCount|image):/m.test(code)) {
        out.tools.push("Helm 3"); out.notes.push("Helm values: use with <code>helm upgrade --install ... -f values.yaml</code>.");
      } else {
        out.notes.push("YAML file: save it with the name shown in the tab or text above; nothing to install.");
      }
    } else if (lang === "ini" && /\[project\]|\[tool\./.test(code)) {
      out.tools.push("uv (or pip)"); out.notes.push("Save as <code>pyproject.toml</code>, then <code>uv sync</code> (or <code>pip install -e .</code>).");
    } else if (lang === "docker") {
      out.tools.push("Docker"); out.notes.push("Build with <code>docker build -t app .</code>, run with <code>docker run --rm -p 8000:8000 app</code>.");
    } else if (lang === "json" || lang === "jsonl") {
      if (/deploymentTemplate\.json/.test(code)) { out.tools.push("Azure CLI"); out.notes.push("Deploy with <code>az deployment group create -g &lt;rg&gt; --template-file azuredeploy.json</code>."); }
      else if (/"servers"\s*:/.test(code)) { out.tools.push("VS Code + GitHub Copilot", "Node.js (npx)"); out.notes.push("Save as <code>.vscode/mcp.json</code>."); }
      else if (/deploymentParameters\.json/.test(code)) { out.notes.push("Parameters file: pass with <code>--parameters @azuredeploy.parameters.json</code>."); }
      else if (/"type"\s*:\s*"Microsoft\.[A-Za-z]+\//.test(code) || /"\[(parameters|variables|reference|resourceId)\(/.test(code)) { out.tools.push("Azure CLI"); out.notes.push("ARM template fragment: paste it into the <code>resources</code> (or matching) block of <code>azuredeploy.json</code> in the ARM starter."); }
      else if (/"messages"\s*:|"preferred_output"/.test(code)) { out.notes.push("Training data in JSONL: one JSON object per line. Save as <code>train.jsonl</code> (the LLM starter includes sample files)."); }
      else if (/"client_filters"|Microsoft\.Targeting/.test(code)) { out.tools.push("Azure App Configuration"); out.notes.push("Create it in App Configuration > Feature manager (Advanced edit), or with <code>az appconfig feature set</code>."); }
      else if (/"skills"\s*:|"capabilities"\s*:/.test(code)) { out.notes.push("Agent card: serve it at <code>/.well-known/agent-card.json</code> on the agent's base URL."); }
      else if (/"Logging"\s*:|"ConnectionStrings"/.test(code)) { out.notes.push("Save as <code>appsettings.json</code> next to <code>Program.cs</code>; .NET loads it automatically."); }
      else { out.notes.push("JSON file: save it with the name shown in the tab or text above."); }
    } else if (lang === "xml") {
      if (/<policies>/.test(code)) { out.tools.push("Azure API Management"); out.notes.push("Paste into the API's policy editor in APIM (Design > Inbound processing > Policy code editor)."); }
    } else if (lang === "kql" || (lang === "sql" && /\|\s*(where|summarize|project)\b/.test(code))) {
      out.tools.push("Log Analytics / Application Insights"); out.notes.push("Run in the Azure portal under <b>Logs</b>, or with <code>az monitor log-analytics query</code>.");
    } else if (lang === "promql") {
      out.tools.push("Prometheus / Grafana"); out.notes.push("Run in Grafana Explore or the Prometheus UI.");
    } else {
      return null;
    }
    return out;
  }

  var PY_KITS = ["python-script", "python-pytest", "python-azure", "llm-python", "langchain-python", "foundry-python", "crewai-python", "autogen-python", "agent-framework", "ado-rest-api"];
  var CS_KITS = ["csharp-console", "csharp-webapi", "csharp-xunit", "agent-framework"];
  var PS_KITS = ["azure-powershell", "ado-rest-api"];
  function kitsFor(lang, kits) {
    var pick = function (list, fallback) { var k = kits.filter(function (x) { return list.indexOf(x) >= 0; }); return k.length ? k : [fallback]; };
    if (lang === "python") return pick(PY_KITS, "python-script");
    if (lang === "csharp") return pick(CS_KITS, "csharp-console");
    if (lang === "powershell") return pick(PS_KITS, "azure-powershell");
    return kits;
  }
  function setupHtml(lang, code, kits) {
    kits = kitsFor(lang, kits);
    var a = analyzeSnippet(lang, code, kits);
    if (!a) return "";
    var rows = [];
    if (lang === "python") {
      var allPk = a.install.concat(a.included);
      if (allPk.length) {
        var cmd = "pip install " + allPk.map(function (p) { return /[\[\]]/.test(p) ? '"' + p + '"' : p; }).join(" ");
        rows.push(["Install", '<code class="cmd">' + esc(cmd) + "</code>" +
          (a.install.length === 0 ? ' <span class="setup-soft">(already in the template\'s requirements.txt)</span>' :
           a.included.length ? ' <span class="setup-soft">(template already has ' + a.included.map(esc).join(", ") + ")</span>" : ""), cmd]);
      } else {
        rows.push(["Install", "Nothing extra: Python standard library only."]);
      }
      if (a.imports.length) rows.push(["Imports", "Add at the top: " + a.imports.map(function (i) { return "<code>" + esc(i) + "</code>"; }).join(" ")]);
    } else if (lang === "csharp") {
      if (a.install.length) rows.push(["Install", a.install.map(function (p) { return '<code class="cmd">dotnet add package ' + esc(p) + "</code>"; }).join(" "),
        a.install.map(function (p) { return "dotnet add package " + p; }).join("\n")]);
      else if (a.included.length) rows.push(["Install", a.included.map(function (p) { return '<code class="cmd">dotnet add package ' + esc(p) + "</code>"; }).join(" ") +
        ' <span class="setup-soft">(already in the template project)</span>', a.included.map(function (p) { return "dotnet add package " + p; }).join("\n")]);
      else rows.push(["Install", "Nothing extra: the .NET base library is enough."]);
      if (a.imports.length) rows.push(["Imports", a.imports.map(function (i) { return "<code>" + esc(i) + "</code>"; }).join(" ")]);
    } else if (lang === "powershell") {
      if (a.install.length) rows.push(["Install", '<code class="cmd">Install-Module ' + esc(a.install.join(", ")) + " -Scope CurrentUser</code>", "Install-Module " + a.install.join(", ") + " -Scope CurrentUser"]);
      else rows.push(["Install", "Nothing extra: built-in PowerShell 7 cmdlets."]);
    }
    if (a.tools.length) rows.push(["Tools", a.tools.map(esc).join(" · ")]);
    if (a.helpers.length && kits.length) {
      var owner = kits.filter(function (k) { return (KIT_HELPERS[k] || []).concat(KIT_PS_HELPERS[k] || []).some(function (h) { return a.helpers.indexOf(h) >= 0; }); })[0] || kits[0];
      rows.push(["Template", "Uses " + a.helpers.map(function (h) { return "<code>" + esc(h) + (/^[a-z_]+$/.test(h) && !/^(client|aclient|aoai|session|project|credential|embeddings|model|model_client)$/.test(h) ? "()" : "") + "</code>"; }).join(", ") +
        ' from the <a href="#" class="open-kit" data-kit="' + esc(owner) + '">' + esc(KITS[owner] ? KITS[owner].title : owner) + "</a> template."]);
    } else if (kits.length && (lang === "python" || lang === "csharp" || lang === "powershell")) {
      rows.push(["Run in", '<a href="#" class="open-kit" data-kit="' + esc(kits[0]) + '">' + esc(KITS[kits[0]] ? KITS[kits[0]].title : kits[0]) + "</a> template: paste between the markers."]);
    }
    a.notes.forEach(function (n) { rows.push(["Note", n]); });
    if (!rows.length) return "";
    return '<div class="setup"><div class="setup-title">Before you run</div>' + rows.map(function (r) {
      return '<div class="setup-row"><b>' + r[0] + "</b><span>" + r[1] + "</span>" +
        (r[2] ? '<button class="setup-copy" data-copy="' + esc(r[2]) + '">Copy</button>' : "") + "</div>";
    }).join("") + "</div>";
  }

  document.addEventListener("click", function (ev) {
    var c = ev.target.closest(".setup-copy");
    if (c) {
      copyText(c.getAttribute("data-copy")).then(function () { c.textContent = "Copied"; setTimeout(function () { c.textContent = "Copy"; }, 1200); });
      return;
    }
    var k = ev.target.closest(".open-kit");
    if (k) {
      ev.preventDefault();
      var kitId = k.getAttribute("data-kit");
      var art = k.closest("[data-sec]");
      var sec = art ? art.getAttribute("data-sec") : null;
      var d = (sec && document.querySelector('details.starter[data-sec="' + sec + '"][data-kit="' + kitId + '"]')) ||
              document.querySelector('details.starter[data-kit="' + kitId + '"]');
      if (d) { d.open = true; d.scrollIntoView({ behavior: "smooth", block: "start" }); }
      else location.hash = "#/templates/" + kitId;
    }
  });

  function renderTemplatesPage(kitId) {
    var used = {};
    TOPICS.forEach(function (t) {
      t.sections.forEach(function (s) {
        (s.templates || []).forEach(function (k) {
          (used[k] = used[k] || []).push('<a href="#/t/' + t.id + "/" + (s.entries[0] ? s.entries[0].id : "") + '">' + esc(t.title) + " › " + esc(s.title) + "</a>");
        });
      });
    });
    var html = '<header class="topic-head" style="--c:#6366f1"><div class="card-icon">⧉</div><div><div class="topic-kicker">Run the snippets</div>' +
      "<h1>Starter templates</h1><p>Each section of the library has a starter project. Download it, paste a snippet between the " +
      "<code>PASTE SNIPPET</code> markers, and run it to see the concept work. Every snippet also has a <b>Before you run</b> note listing what to install and import.</p></div></header>";
    Object.keys(KITS).forEach(function (k) {
      html += '<div class="tpl-card" id="tpl-' + esc(k) + '">' + starterHtml(k, "page", k === kitId) +
        '<div class="tpl-used"><b>Used in:</b> ' + (used[k] || ["(reference)"]).join(" · ") + "</div></div>";
    });
    $("#main").innerHTML = '<div class="topic-wrap">' + html + "</div>";
    $("#toc").innerHTML = '<div class="toc-title">Templates</div>' + Object.keys(KITS).map(function (k) {
      return '<a href="#/templates/' + esc(k) + '">' + esc(KITS[k].title) + "</a>";
    }).join("");
    wireStarters($("#main"));
    if (kitId) { var el = document.getElementById("tpl-" + kitId); if (el) setTimeout(function () { el.scrollIntoView({ block: "start" }); }, 50); }
    else window.scrollTo(0, 0);
  }

  // ---------- Sidebar ----------
  function buildSidebar() {
    var html = '<a class="nav-link" href="#/" data-home><span class="nav-icon" style="background:linear-gradient(135deg,#6366f1,#ec4899)">⌂</span><span class="nav-title">Home</span></a>';
    html += '<a class="nav-link" href="#/templates" data-templates><span class="nav-icon" style="background:linear-gradient(135deg,#0ea5e9,#10b981)">⧉</span><span class="nav-title">Starter templates</span><span class="nav-count">' + Object.keys(KITS).length + "</span></a>";
    html += '<div class="nav-label">Topics</div>';
    TOPICS.forEach(function (t) {
      html += '<div class="nav-topic" data-topic="' + t.id + '">' +
        '<a class="nav-link" href="#/t/' + t.id + '"><span class="nav-icon" style="background:' + t.color + '">' + esc(t.icon) + "</span>" +
        '<span class="nav-title"><span class="toc-num">' + t.num + '.</span> ' + esc(t.title) + '</span><span class="nav-count">' + t.count + "</span>" +
        '<svg class="nav-chevron" width="14" height="14" viewBox="0 0 24 24"><path d="M9 6l6 6-6 6" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"/></svg></a>' +
        '<div class="nav-sub">';
      t.sections.forEach(function (s) {
        html += '<div class="nav-section">' + s.num + ". " + esc(s.title) + "</div>";
        s.entries.forEach(function (e) {
          html += '<a class="nav-entry" href="#/t/' + t.id + "/" + e.id + '" data-entry="' + e.id + '"><span class="toc-num">' + e.num + "</span> " + esc(e.title) + "</a>";
        });
      });
      html += "</div></div>";
    });
    $("#sidebar").innerHTML = html;
  }

  function updateSidebar(topicId, entryId) {
    $$(".nav-link").forEach(function (a) { a.classList.remove("active"); });
    $$(".nav-topic").forEach(function (n) {
      var on = n.getAttribute("data-topic") === topicId;
      n.classList.toggle("open", on);
      if (on) n.querySelector(".nav-link").classList.add("active");
    });
    if (!topicId) $("[data-home]").classList.add("active");
    setActiveEntry(entryId);
  }
  function setActiveEntry(entryId) {
    $$(".nav-entry").forEach(function (a) { a.classList.toggle("active", !!entryId && a.getAttribute("data-entry") === entryId && a.closest(".nav-topic.open")); });
    $$(".toc a[data-entry]").forEach(function (a) { a.classList.toggle("active", a.getAttribute("data-entry") === entryId); });
  }

  // ---------- Views ----------
  function levelCounts(t) {
    var c = { beginner: 0, intermediate: 0, advanced: 0 };
    t.sections.forEach(function (s) { s.entries.forEach(function (e) { if (c[e.level] !== undefined) c[e.level]++; }); });
    return c;
  }

  function renderHome() {
    var total = ENTRIES.length;
    var langs = {};
    ENTRIES.forEach(function (e) {
      (e.body.match(/```(\w+)/g) || []).forEach(function (m) {
        var l = m.slice(3).toLowerCase(); if (l !== "mermaid") langs[LANG_NAMES[l] || l] = 1;
      });
    });
    var diagrams = ENTRIES.reduce(function (n, e) { return n + (e.body.match(/```mermaid/g) || []).length; }, 0);
    var html = '<section class="hero"><h1>Concept-first snippets for <span class="grad">Cloud, DevOps &amp; AI</span> engineering</h1>' +
      "<p>Each entry explains the idea first, shows a diagram where a flow helps, then gives a short, copy-ready example in C#, Python, PowerShell, YAML, ARM or Terraform.</p>" +
      '<div class="hero-stats"><div class="hero-stat"><b>' + TOPICS.length + "</b><span>topics</span></div>" +
      '<div class="hero-stat"><b>' + total + "</b><span>snippets</span></div>" +
      '<div class="hero-stat"><b>' + diagrams + "</b><span>diagrams</span></div>" +
      '<div class="hero-stat"><b>' + Object.keys(langs).length + "</b><span>languages</span></div></div>" +
      '<div class="hero-hint">Press <kbd>/</kbd> to search anything, like <em>retry</em>, <em>helm</em>, <em>guardrail</em> or <em>pipeline cache</em>.</div></section>';

    html += '<a class="tpl-banner" href="#/templates"><span class="tpl-banner-icon">⧉</span><span><b>Run any snippet:</b> every section has a starter template. ' +
      'Download it, paste the snippet between the markers and run it. Each snippet lists what to install and import first.</span><span class="tpl-banner-go">Starter templates →</span></a>';
    html += '<h2 class="section-title">Learning path: read the topics in this order</h2><div class="cards">';
    TOPICS.forEach(function (t) {
      var lc = levelCounts(t);
      html += '<a class="card" href="#/t/' + t.id + '" style="--c:' + t.color + '"><div class="card-top"><div class="card-icon">' + esc(t.icon) + "</div>" +
        '<div class="card-step">Topic ' + t.num + "</div></div>" +
        "<h3>" + esc(t.title) + "</h3><p>" + esc(t.subtitle) + "</p>" +
        '<ol class="card-path">' + t.sections.map(function (s) { return "<li>" + esc(s.title) + "</li>"; }).join("") + "</ol>" +
        '<div class="card-foot"><span>' + t.count + " snippets</span><span>" + t.sections.length + " sections</span>" +
        (lc.advanced ? "<span>" + lc.advanced + " advanced</span>" : "") + "</div></a>";
    });
    html += "</div>";
    html += '<div class="footer">Add or edit snippets in <code>content/*.md</code>, then run <code>python3 build.py</code>.</div>';
    $("#main").innerHTML = html;
    $("#toc").innerHTML = "";
    document.title = "SnippetLib · Cloud, DevOps & AI Engineering Snippets";
  }

  var levelFilter = "all";

  function renderTopic(t, entryId) {
    var lc = levelCounts(t);
    var html = '<header class="topic-head" style="--c:' + t.color + '"><div class="card-icon">' + esc(t.icon) + "</div><div>" +
      '<div class="card-step">Topic ' + t.num + " of " + TOPICS.length + "</div><h1>" + esc(t.title) + "</h1><p>" + esc(t.subtitle) + "</p></div></header>";
    if (t.intro) html += '<div class="topic-intro md">' + md(t.intro) + "</div>";
    html += '<div class="filters"><span class="lbl">Level</span>' +
      chip("all", "All · " + t.count) +
      chip("beginner", '<span class="dot" style="background:var(--lv-beginner)"></span>Beginner · ' + lc.beginner) +
      chip("intermediate", '<span class="dot" style="background:var(--lv-intermediate)"></span>Intermediate · ' + lc.intermediate) +
      chip("advanced", '<span class="dot" style="background:var(--lv-advanced)"></span>Advanced · ' + lc.advanced) + "</div>";
    html += '<div id="entries"></div>';

    var idx = TOPICS.indexOf(t);
    var prev = TOPICS[idx - 1], next = TOPICS[idx + 1];
    html += '<nav class="pager">' +
      (prev ? '<a href="#/t/' + prev.id + '"><small>← Previous</small>' + esc(prev.title) + "</a>" : "<span></span>") +
      (next ? '<a class="next" href="#/t/' + next.id + '"><small>Next →</small>' + esc(next.title) + "</a>" : "<span></span>") + "</nav>";
    $("#main").innerHTML = html;
    var intro = $(".topic-intro", $("#main"));
    if (intro) { enhanceCode(intro); renderDiagrams(intro); }

    $$(".chip", $("#main")).forEach(function (c) {
      c.addEventListener("click", function () { levelFilter = c.getAttribute("data-level"); renderEntries(t); });
    });
    renderEntries(t);
    document.title = t.title + " · SnippetLib";

    if (entryId) {
      var el = document.getElementById("e-" + entryId);
      if (el && el.style.display === "none") { levelFilter = "all"; renderEntries(t); el = document.getElementById("e-" + entryId); }
      if (el) {
        requestAnimationFrame(function () {
          el.scrollIntoView({ block: "start" });
          el.classList.add("flash");
        });
      }
    } else {
      window.scrollTo(0, 0);
    }
  }

  function chip(level, label) {
    return '<button class="chip' + (levelFilter === level ? " on" : "") + '" data-level="' + level + '">' + label + "</button>";
  }

  function renderEntries(t) {
    $$(".chip", $("#main")).forEach(function (c) { c.classList.toggle("on", c.getAttribute("data-level") === levelFilter); });
    var html = "", toc = '<div class="toc-title">On this page</div>';
    var shown = 0;
    t.sections.forEach(function (s, si) {
      var list = s.entries.filter(function (e) { return levelFilter === "all" || e.level === levelFilter; });
      if (!list.length) return;
      var sid = "s-" + si;
      html += '<div class="sec-head" id="' + sid + '"><span class="sec-num">' + s.num + '</span><h2>' + esc(s.title) + "</h2><span>" + list.length + " snippet" + (list.length > 1 ? "s" : "") + "</span></div>";
      (s.templates || []).forEach(function (k) { html += starterHtml(k, sid, false); });
      toc += '<a class="sec" href="#/t/' + t.id + "/" + (list[0].id) + '">' + s.num + ". " + esc(s.title) + "</a>";
      list.forEach(function (e) {
        shown++;
        html += '<article class="entry" id="e-' + e.id + '" data-entry="' + e.id + '" data-sec="' + sid + '" data-kits="' + esc((s.templates || []).join(",")) + '"><div class="entry-head"><h3><span class="entry-num">' + e.num + "</span>" + esc(e.title) +
          '<a class="anchor" href="#/t/' + t.id + "/" + e.id + '" title="Link to this snippet">#</a></h3>' +
          (e.level ? '<span class="level ' + e.level + '">' + e.level + "</span>" : "") + "</div>" +
          (e.tags.length ? '<div class="tags">' + e.tags.map(function (g) { return '<span class="tag" data-tag="' + esc(g) + '">#' + esc(g) + "</span>"; }).join("") + "</div>" : "") +
          '<div class="md">' + md(e.body) + "</div></article>";
        toc += '<a href="#/t/' + t.id + "/" + e.id + '" data-entry="' + e.id + '"><span class="toc-num">' + e.num + "</span> " + esc(e.title) + "</a>";
      });
    });
    if (!shown) html = '<div class="empty-note">No snippets at this level yet.</div>';
    var box = $("#entries");
    box.innerHTML = html;
    enhanceCode(box);
    wireStarters(box);
    renderDiagrams(box);
    $$(".tag", box).forEach(function (tg) {
      tg.addEventListener("click", function () { var s = $("#search"); s.value = tg.getAttribute("data-tag"); s.focus(); doSearch(); });
    });
    $("#toc").innerHTML = toc;
    observeEntries();
  }

  var observer;
  function observeEntries() {
    if (observer) observer.disconnect();
    if (!("IntersectionObserver" in window)) return;
    observer = new IntersectionObserver(function (items) {
      items.forEach(function (it) {
        if (it.isIntersecting) setActiveEntry(it.target.getAttribute("data-entry"));
      });
    }, { rootMargin: "-80px 0px -70% 0px" });
    $$(".entry").forEach(function (el) { observer.observe(el); });
  }

  // ---------- Router ----------
  var currentTopic = null;
  function route() {
    var h = location.hash.replace(/^#\/?/, "");
    var parts = h.split("/");
    document.body.classList.remove("nav-open");
    if (parts[0] === "t" && parts[1]) {
      var t = TOPICS.filter(function (x) { return x.id === parts[1]; })[0];
      if (t) {
        var entryId = parts[2] || null;
        if (currentTopic === t && entryId) {
          // Same topic: just scroll.
          var el = document.getElementById("e-" + entryId);
          if (el && el.style.display !== "none") {
            el.scrollIntoView({ block: "start" });
            el.classList.remove("flash"); void el.offsetWidth; el.classList.add("flash");
            updateSidebar(t.id, entryId);
            return;
          }
        }
        if (currentTopic !== t) levelFilter = "all";
        currentTopic = t;
        renderTopic(t, entryId);
        updateSidebar(t.id, entryId);
        return;
      }
    }
    currentTopic = null;
    if (parts[0] === "templates") {
      renderTemplatesPage(parts[1] || null);
      updateSidebar(null, null);
      $$(".nav-link[data-home]").forEach(function (a) { a.classList.remove("active"); });
      $$(".nav-link[data-templates]").forEach(function (a) { a.classList.add("active"); });
      document.title = "Starter templates · SnippetLib";
      return;
    }
    renderHome();
    updateSidebar(null, null);
    window.scrollTo(0, 0);
  }

  // ---------- Search ----------
  var active = -1, results = [];
  function scoreEntry(e, terms) {
    var score = 0;
    for (var i = 0; i < terms.length; i++) {
      var q = terms[i], s = 0;
      if (e.searchTitle.indexOf(q) >= 0) s += e.searchTitle.indexOf(q) === 0 ? 14 : 10;
      if (e.searchTags.indexOf(q) >= 0) s += 7;
      if (e.topic.title.toLowerCase().indexOf(q) >= 0) s += 3;
      if (e.section.toLowerCase().indexOf(q) >= 0) s += 3;
      if (e.searchPlain.indexOf(q) >= 0) s += 2;
      if (e.codeText.indexOf(q) >= 0) s += 1;
      if (!s) return 0;
      score += s;
    }
    return score;
  }
  function highlight(text, terms) {
    var out = esc(text);
    terms.forEach(function (q) {
      if (q.length < 2) return;
      out = out.replace(new RegExp("(" + q.replace(/[.*+?^${}()|[\]\\]/g, "\\$&") + ")", "ig"), "<mark>$1</mark>");
    });
    return out;
  }
  function snippetFor(e, terms) {
    var p = e.plain, lp = e.searchPlain, at = -1;
    for (var i = 0; i < terms.length && at < 0; i++) at = lp.indexOf(terms[i]);
    var start = Math.max(0, at - 50);
    return (start > 0 ? "…" : "") + p.slice(start, start + 170);
  }
  function doSearch() {
    var q = $("#search").value.trim().toLowerCase();
    var box = $("#searchResults");
    if (!q) { box.classList.remove("open"); box.innerHTML = ""; results = []; return; }
    var terms = q.split(/\s+/).filter(Boolean);
    results = ENTRIES.map(function (e) { return { e: e, s: scoreEntry(e, terms) }; })
      .filter(function (r) { return r.s > 0; })
      .sort(function (a, b) { return b.s - a.s; })
      .slice(0, 30);
    active = results.length ? 0 : -1;
    if (!results.length) {
      box.innerHTML = '<div class="sr-empty">No snippets match “' + esc(q) + "”.</div>";
    } else {
      box.innerHTML = results.map(function (r, i) {
        var e = r.e;
        return '<a class="sr-item' + (i === 0 ? " active" : "") + '" href="#/t/' + e.topic.id + "/" + e.id + '" data-i="' + i + '">' +
          '<span class="sr-badge" style="background:' + e.topic.color + '">' + esc(e.topic.icon) + "</span><span>" +
          '<div class="sr-title">' + highlight(e.title, terms) + "</div>" +
          '<div class="sr-meta">' + esc(e.topic.title) + " › " + esc(e.section) + (e.level ? " · " + e.level : "") + "</div>" +
          '<div class="sr-snip">' + highlight(snippetFor(e, terms), terms) + "</div></span></a>";
      }).join("");
    }
    box.classList.add("open");
  }
  function moveActive(d) {
    var items = $$(".sr-item");
    if (!items.length) return;
    active = (active + d + items.length) % items.length;
    items.forEach(function (it, i) { it.classList.toggle("active", i === active); });
    items[active].scrollIntoView({ block: "nearest" });
  }
  function closeSearch() { $("#searchResults").classList.remove("open"); }

  // ---------- Wire up ----------
  function init() {
    buildSidebar();
    initMermaid();

    var search = $("#search");
    search.addEventListener("input", doSearch);
    search.addEventListener("focus", function () { if (search.value.trim()) doSearch(); });
    search.addEventListener("keydown", function (ev) {
      if (ev.key === "ArrowDown") { ev.preventDefault(); moveActive(1); }
      else if (ev.key === "ArrowUp") { ev.preventDefault(); moveActive(-1); }
      else if (ev.key === "Enter") {
        var r = results[active];
        if (r) { location.hash = "#/t/" + r.e.topic.id + "/" + r.e.id; closeSearch(); search.blur(); }
      } else if (ev.key === "Escape") { closeSearch(); search.blur(); }
    });
    $("#searchResults").addEventListener("click", function () { closeSearch(); search.blur(); });
    document.addEventListener("click", function (ev) { if (!$("#searchWrap").contains(ev.target)) closeSearch(); });
    document.addEventListener("keydown", function (ev) {
      var tag = (document.activeElement && document.activeElement.tagName) || "";
      if ((ev.key === "/" && tag !== "INPUT" && tag !== "TEXTAREA") || ((ev.metaKey || ev.ctrlKey) && ev.key.toLowerCase() === "k")) {
        ev.preventDefault(); search.focus(); search.select();
      }
    });

    $("#themeBtn").addEventListener("click", function () {
      var cur = document.documentElement.getAttribute("data-theme") === "dark" ? "light" : "dark";
      document.documentElement.setAttribute("data-theme", cur);
      localStorage.setItem("snippetlib-theme", cur);
      initMermaid();
      if (currentTopic) {
        var y = window.scrollY;
        renderEntries(currentTopic);
        window.scrollTo(0, y);
      }
    });
    $("#menuBtn").addEventListener("click", function () { document.body.classList.toggle("nav-open"); });
    $("#scrim").addEventListener("click", function () { document.body.classList.remove("nav-open"); });
    // Clicking a topic row that is already open toggles it.
    $("#sidebar").addEventListener("click", function (ev) {
      var link = ev.target.closest(".nav-topic > .nav-link");
      if (!link) return;
      var node = link.parentNode;
      if (location.hash === link.getAttribute("href") && node.classList.contains("open")) {
        ev.preventDefault(); node.classList.remove("open");
      }
    });

    window.addEventListener("hashchange", route);
    route();
  }

  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", init);
  else init();
})();
