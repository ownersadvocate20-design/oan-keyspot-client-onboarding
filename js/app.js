/* OAN at Key Spot — client onboarding.
   One packet, five steps. Drafts stay in this browser. */
(function () {
  "use strict";

  const KEY = "oan-keyspot-onboarding-v1";
  const STEPS = ["Contact", "Choose", "Details", "Sign", "Review"];
  const SERVICES = ["readiness", "grants", "ambassador", "coo"];
  const FORMSPREE_ENDPOINT = document.querySelector('meta[name="formspree-endpoint"]')?.content.trim() || "";

  const form = document.getElementById("packet");
  const canvas = document.getElementById("signature");
  const ctx = canvas.getContext("2d");

  let step = 0;
  let hasInk = false;
  let storedSig = "";
  let mute = false;
  let saveTimer = 0;
  let drawing = false;
  let lastPoint = null;
  let registeredEmail = "";

  const $ = (id) => document.getElementById(id);

  function setInkStyle() {
    ctx.strokeStyle = "#1F3A5F";
    ctx.lineWidth = 3.5;
    ctx.lineCap = "round";
    ctx.lineJoin = "round";
  }

  function blankCanvas() {
    ctx.fillStyle = "#ffffff";
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    setInkStyle();
  }

  function point(event) {
    const rect = canvas.getBoundingClientRect();
    return {
      x: ((event.clientX - rect.left) * canvas.width) / rect.width,
      y: ((event.clientY - rect.top) * canvas.height) / rect.height
    };
  }

  function todayISO() {
    const now = new Date();
    const z = (n) => String(n).padStart(2, "0");
    return now.getFullYear() + "-" + z(now.getMonth() + 1) + "-" + z(now.getDate());
  }

  function formatDate(iso) {
    if (!iso || !/^\d{4}-\d{2}-\d{2}$/.test(iso)) return iso || "";
    const [y, m, d] = iso.split("-").map(Number);
    return new Date(y, m - 1, d).toLocaleDateString("en-US", {
      month: "long",
      day: "numeric",
      year: "numeric"
    });
  }

  function money(n) {
    return new Intl.NumberFormat("en-US", {
      style: "currency",
      currency: "USD",
      maximumFractionDigits: 0
    }).format(Math.round(n));
  }

  function slug(value) {
    return (value || "client").toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "").slice(0, 40) || "client";
  }

  function val(name) {
    const el = form.elements.namedItem(name);
    if (!el) return "";
    if (typeof RadioNodeList !== "undefined" && el instanceof RadioNodeList) {
      const items = [...el];
      if (!items.length) return "";
      if (items[0].type === "checkbox") return items.filter((item) => item.checked).map((item) => item.value);
      const picked = items.find((item) => item.checked);
      return picked ? picked.value : "";
    }
    if (el.type === "checkbox") return el.checked ? el.value : "";
    if (el.type === "radio") return el.checked ? el.value : "";
    return (el.value || "").trim();
  }

  function filled(value) {
    return Array.isArray(value) ? value.length > 0 : String(value || "").trim().length > 0;
  }

  function listVal(name) {
    const value = val(name);
    return Array.isArray(value) ? value.join(", ") : value || "";
  }

  function isOn(name) {
    return val(name) === "yes";
  }

  function emailOk() {
    return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(val("email"));
  }

  function phoneOk() {
    return (val("phone").match(/\d/g) || []).length >= 10;
  }

  function selected() {
    const value = val("pick");
    return new Set(Array.isArray(value) ? value : value ? [value] : []);
  }

  function flags() {
    const has = (id) => selected().has(id);
    const agreement = has("agreement");
    const bid = has("bid");
    const match = has("match");
    const fsbo = has("fsbo");
    return {
      service: SERVICES.some(has),
      agreement,
      bid,
      match,
      fsbo,
      cs: has("cs"),
      care: has("care"),
      project: agreement || bid,
      both: agreement && bid,
      realestate: match || fsbo
    };
  }

  function checksFor(index) {
    const f = flags();
    if (index === 0) {
      return [
        { id: "contactName", ok: val("contactName").length > 1, msg: "Enter your name." },
        { id: "email", ok: emailOk(), msg: "Enter a valid email." },
        { id: "phone", ok: phoneOk(), msg: "Enter a 10-digit phone number." }
      ];
    }
    if (index === 1) {
      return [{ id: "pick", ok: selected().size > 0, msg: "Choose at least one item." }];
    }
    if (index === 2) {
      const list = [];
      if (f.service) list.push({ id: "goals", ok: val("goals").length > 0, msg: "Enter the main goal." });
      if (f.project) {
        list.push({ id: "projectTitle", ok: val("projectTitle").length > 0, msg: "Enter the project title." });
        list.push({ id: "projectScope", ok: val("projectScope").length > 0, msg: "Add a short scope." });
      }
      if (f.agreement) list.push({ id: "tier", ok: val("tier").length > 0, msg: "Select a tier." });
      if (f.bid) {
        list.push({ id: "bidClass", ok: filled(val("bidClass")), msg: "Select a project type." });
        list.push({ id: "bidBudget", ok: val("bidBudget").length > 0, msg: "Select a budget range." });
      }
      if (f.match) {
        list.push({ id: "matchFor", ok: val("matchFor").length > 0, msg: "Choose what you are looking for." });
        list.push({ id: "matchLocation", ok: val("matchLocation").length > 0, msg: "Enter the target location." });
        list.push({ id: "matchTimeline", ok: val("matchTimeline").length > 0, msg: "Select a timeline." });
        list.push({ id: "hasAgent", ok: val("hasAgent").length > 0, msg: "Let us know if you already have an agent." });
      }
      if (f.fsbo) {
        list.push({ id: "fsboAddress", ok: val("fsboAddress").length > 0, msg: "Enter the property address." });
        list.push({ id: "fsboPrice", ok: Number(val("fsboPrice")) > 0, msg: "Enter a sale price." });
        list.push({ id: "fsboTrack", ok: val("fsboTrack").length > 0, msg: "Select a listing track." });
      }
      if (f.cs) {
        list.push({ id: "studentName", ok: val("studentName").length > 1, msg: "Enter the student name." });
        list.push({ id: "grade", ok: val("grade").length > 0, msg: "Select a grade." });
        list.push({ id: "school", ok: val("school").length > 0, msg: "Enter the school." });
        list.push({ id: "course", ok: filled(val("course")), msg: "Select at least one course." });
        list.push({ id: "csConsent", ok: isOn("csConsent"), msg: "A parent or guardian needs to consent." });
      }
      if (f.care) {
        list.push({ id: "careRole", ok: val("careRole").length > 0, msg: "Select who you are." });
        list.push({ id: "careWhere", ok: val("careWhere").length > 0, msg: "Select a location." });
        list.push({ id: "careNeed", ok: filled(val("careNeed")), msg: "Select at least one kind of help." });
      }
      if (!list.length) list.push({ id: "pick", ok: false, msg: "Choose at least one item." });
      return list;
    }
    if (index === 3) {
      const list = [
        { id: "signature", ok: hasInk || val("signatureTyped").length > 1, msg: "Draw or type your signature." },
        { id: "signatureDate", ok: val("signatureDate").length > 0, msg: "Enter the date." },
        { id: "signerName", ok: val("signerName").length > 1, msg: "Enter the printed name." },
        { id: "ackAccurate", ok: isOn("ackAccurate"), msg: "Confirm the information is accurate." },
        { id: "ackNoSensitive", ok: isOn("ackNoSensitive"), msg: "Confirm you left out sensitive numbers." }
      ];
      if (f.agreement) list.push({ id: "ackTier", ok: isOn("ackTier"), msg: "Accept the selected tier." });
      if (f.realestate) list.push({ id: "ackRealEstate", ok: isOn("ackRealEstate"), msg: "Confirm the real estate notice." });
      return list;
    }
    return [];
  }

  function validateStep(index) {
    return checksFor(index).filter((item) => !item.ok);
  }

  function allErrors() {
    return [0, 1, 2, 3].flatMap((index) => validateStep(index));
  }

  function rows(pairs) {
    return pairs.filter(([, value]) => value != null && String(value).trim() !== "");
  }

  function placeLine() {
    const cityState = [val("city"), val("state")].filter(Boolean).join(", ");
    return [cityState, val("zip")].filter(Boolean).join(" ");
  }

  function nets() {
    const price = Number(val("fsboPrice"));
    if (!(price > 0)) return null;
    const mortgage = Number(val("fsboMortgage")) || 0;
    const closing = price * ((Number(val("fsboClosing")) || 0) / 100);
    const buyer = price * ((Number(val("fsboBuyer")) || 0) / 100);
    return {
      flat: price - 500 - buyer - closing - mortgage,
      traditional: price - price * 0.06 - closing - mortgage,
      unlisted: price - buyer - closing - mortgage - price * 0.05,
      saved: Math.max(0, price * 0.03 - 500)
    };
  }

  function packetSections() {
    const f = flags();
    const sections = [];
    const edit = (editStep, anchor) => ({ editStep, anchor });

    sections.push({
      title: "Contact",
      ...edit(0),
      rows: rows([
        ["Name", val("contactName")],
        ["Organization", val("organization")],
        ["Role", val("roleTitle")],
        ["Email", val("email")],
        ["Phone", val("phone")],
        ["Best contact", val("contactMethod")],
        ["Best time", val("contactTime")],
        ["Address", val("address")],
        ["City, state, ZIP", placeLine()],
        ["Website", val("website")]
      ])
    });

    if (f.service) {
      sections.push({
        title: "New client services",
        ...edit(2, "detail-services"),
        rows: rows([
          ["Services", [...document.querySelectorAll("input[name='pick']:checked")].filter((input) => SERVICES.includes(input.value)).map((input) => input.dataset.label).join(", ")],
          ["Goal", val("goals")],
          ["Start", formatDate(val("startDate"))],
          ["Duration", val("duration")],
          ["Budget", val("engagementBudget")],
          ["Communities", listVal("region")],
          ["Other community", val("regionOther")],
          ["Updates", val("reporting")],
          ["Key Spot role", val("keyspot")],
          ["Host CS or AI courses", val("courseHost")],
          ["Payment model", val("payModel")],
          ["Investment", val("investment")],
          ["Payment method", val("payMethod")],
          ["Notes", val("serviceNotes")]
        ])
      });
    }

    if (f.project) {
      sections.push({
        title: f.both ? "Project agreement and quote" : f.agreement ? "Project agreement" : "Site bid and quote",
        ...edit(2, "detail-project"),
        rows: rows([
          ["Title", val("projectTitle")],
          ["Location", val("projectLocation")],
          ["Scope", val("projectScope")],
          ["Sponsor", f.agreement ? val("sponsor") : ""],
          ["Process owner", f.agreement ? val("processOwner") : ""],
          ["Problem", f.agreement ? val("problem") : ""],
          ["Project goal", f.agreement ? val("smartGoal") : ""],
          ["Tier", f.agreement ? val("tier") : ""],
          ["Total budget", f.agreement ? val("totalBudget") : ""],
          ["Retainer", f.agreement ? val("retainer") : ""],
          ["Payment plan", f.agreement ? val("paymentPlan") : ""],
          ["Project type", f.bid ? listVal("bidClass") : ""],
          ["Quote budget", f.bid ? val("bidBudget") : ""]
        ])
      });
    }

    if (f.match) {
      sections.push({
        title: "Property and asset match",
        ...edit(2, "detail-match"),
        rows: rows([
          ["Looking for", val("matchFor")],
          ["Other", val("matchOther")],
          ["Location", val("matchLocation")],
          ["Bedrooms", val("beds")],
          ["Bathrooms", val("baths")],
          ["Size", val("sqft")],
          ["Budget", val("matchBudget")],
          ["Timeline", val("matchTimeline")],
          ["Already has an agent", val("hasAgent")]
        ])
      });
    }

    if (f.fsbo) {
      const estimate = nets();
      const audits = val("audit");
      const auditText = Array.isArray(audits) && audits.length
        ? audits.join(", ") + " (" + audits.length + " of " + document.querySelectorAll("input[name='audit']").length + ")"
        : "";
      sections.push({
        title: "FSBO pre-listing",
        ...edit(2, "detail-fsbo"),
        rows: rows([
          ["Property", val("fsboAddress")],
          ["Sale price", Number(val("fsboPrice")) > 0 ? money(Number(val("fsboPrice"))) : ""],
          ["Beds", val("fsboBeds")],
          ["Baths", val("fsboBaths")],
          ["Sq ft", val("fsboSqft")],
          ["Year built", val("fsboYear")],
          ["Lot", val("fsboLot")],
          ["Features", listVal("feature")],
          ["Mortgage payoff", val("fsboMortgage") ? money(Number(val("fsboMortgage")) || 0) : ""],
          ["Closing costs", val("fsboClosing") ? val("fsboClosing") + "%" : ""],
          ["Buyer broker", val("fsboBuyer") ? val("fsboBuyer") + "%" : ""],
          ["Flat-fee net", estimate ? money(estimate.flat) : ""],
          ["Traditional net", estimate ? money(estimate.traditional) : ""],
          ["Unlisted net, minus 5%", estimate ? money(estimate.unlisted) : ""],
          ["Listing track", val("fsboTrack")],
          ["Timeline", val("fsboTimeline")],
          ["Prep checklist", auditText],
          ["Selling notes", val("fsboNotes")]
        ])
      });
    }

    if (f.cs) {
      sections.push({
        title: "Ohio CS Promise application",
        ...edit(2, "detail-cs"),
        rows: rows([
          ["Student", val("studentName")],
          ["Grade", val("grade")],
          ["School", val("school")],
          ["School already offers these courses", val("schoolOffers")],
          ["Courses", listVal("course")],
          ["Parent wants course access", val("parentAccess")],
          ["Workforce interest", listVal("workforce")],
          ["Family meet-up", val("meetups")],
          ["Parent or guardian consent", isOn("csConsent") ? "Yes" : ""]
        ])
      });
    }

    if (f.care) {
      sections.push({
        title: "Care navigation and partner inquiry",
        ...edit(2, "detail-care"),
        rows: rows([
          ["Who", val("careRole")],
          ["Where", val("careWhere")],
          ["Help needed", listVal("careNeed")],
          ["Notes", val("careNotes")]
        ])
      });
    }

    const sigBits = [];
    if (val("signatureTyped")) sigBits.push(val("signatureTyped"));
    if (hasInk) sigBits.push("drawn on the form");
    const agreed = [];
    if (isOn("ackAccurate")) agreed.push("Information is accurate and the signer is authorized");
    if (isOn("ackNoSensitive")) agreed.push("No health information, SSN, or card number included");
    if (f.agreement && isOn("ackTier")) agreed.push("Selected tier accepted; commissions are separate");
    if (f.realestate && isOn("ackRealEstate")) agreed.push("Real estate notice acknowledged; this is not an agency agreement");
    sections.push({
      title: "Signature",
      ...edit(3),
      image: hasInk ? storedSig : "",
      script: val("signatureTyped"),
      rows: rows([
        ["Signature", sigBits.join(" · ")],
        ["Printed name", val("signerName")],
        ["Title", val("signerTitle")],
        ["Date", formatDate(val("signatureDate"))],
        ["Agreed", agreed.join("; ")]
      ])
    });

    return sections;
  }

  function packetText() {
    const lines = ["OAN AT KEY SPOT — CLIENT PACKET", ""];
    packetSections().forEach((section) => {
      lines.push(section.title.toUpperCase());
      section.rows.forEach(([label, value]) => lines.push(label + ": " + value));
      lines.push("");
    });
    lines.push("Denise Hernandez, Lead PMP, REALTOR®");
    lines.push("Owners Agency LTD DBA OAN at Key Spot App and Event Center");
    lines.push("10088 Springfield Pike, Ste 100, Cincinnati, OH 45215");
    lines.push("(513) 268-6965 · ownersadvocate20@gmail.com");
    lines.push("https://www.keyspotapp.com");
    return lines.join("\n");
  }

  function el(tag, className, text) {
    const node = document.createElement(tag);
    if (className) node.className = className;
    if (text != null) node.textContent = text;
    return node;
  }

  function fillPacket(container, mode) {
    container.replaceChildren();
    if (mode === "print") {
      const head = el("div", "letterhead");
      const img = document.createElement("img");
      img.src = "assets/ks_trademark_logo.jpg";
      img.alt = "Key Spot by Quality SAP";
      const copy = el("div");
      copy.append(
        el("h1", "", "Client packet"),
        el("p", "", "Owners Advocate Network at Key Spot App & Event Center"),
        el("p", "", "Prepared for " + (val("contactName") || "Client") + " · " + (formatDate(val("signatureDate")) || formatDate(todayISO())))
      );
      head.append(img, copy);
      container.append(head);
      if (allErrors().length) container.append(el("p", "draft-flag", "DRAFT — required items are still missing."));
    }

    packetSections().forEach((section) => {
      const group = el("section", "group");
      const head = el("div", "group-head");
      head.append(el("h3", "", section.title));
      if (mode === "review" && section.editStep != null) {
        const button = el("button", "text-btn", "Edit");
        button.type = "button";
        button.addEventListener("click", () => {
          go(section.editStep);
          if (section.anchor) requestAnimationFrame(() => $(section.anchor)?.scrollIntoView({ block: "start" }));
        });
        head.append(button);
      }
      group.append(head);
      if (section.image) {
        const img = document.createElement("img");
        img.className = "sig-preview";
        img.alt = "Drawn signature";
        img.src = section.image;
        group.append(img);
      }
      if (section.script) group.append(el("p", "script", section.script));
      const hideSigRow = (section.image || section.script);
      const dl = document.createElement("dl");
      section.rows.forEach(([label, value]) => {
        if (hideSigRow && label === "Signature") return;
        const row = el("div");
        row.append(el("dt", "", label), el("dd", "", value));
        dl.append(row);
      });
      group.append(dl);
      container.append(group);
    });

    if (mode === "print") {
      const foot = el("div", "print-foot");
      foot.append(
        el("p", "", "Denise Hernandez, Lead PMP, REALTOR® · Owners Agency LTD DBA OAN at Key Spot App and Event Center"),
        el("p", "", "10088 Springfield Pike, Ste 100, Cincinnati, OH 45215 · (513) 268-6965 · ownersadvocate20@gmail.com"),
        el("p", "", "Ohio Real Estate Salesperson SAL.2026004798 · Plum Tree Realty, LLC REC.2011001311 · 9078 Union Centre Blvd Ste 350, West Chester, OH 45069-4992"),
        el("p", "", "Real estate outside Ohio is referred to a licensed broker in that state. Equal Housing Opportunity."),
        el("p", "", "Do not send health information, Social Security numbers, or card numbers. This packet was prepared in the sender's browser.")
      );
      container.append(foot);
    }
  }

  function renderReview() {
    const gaps = allErrors();
    $("review-gaps").hidden = gaps.length === 0;
    const list = $("gap-list");
    list.replaceChildren();
    gaps.forEach((err) => {
      const item = document.createElement("li");
      const button = el("button", "text-btn", err.msg);
      button.type = "button";
      button.addEventListener("click", () => reveal([err]));
      item.append(button);
      list.append(item);
    });
    fillPacket($("review-body"), "review");
  }

  function updateContext() {
    const text = [...document.querySelectorAll("input[name='pick']:checked")].map((input) => input.dataset.label).join(" · ");
    document.querySelectorAll(".context-line").forEach((node) => {
      node.textContent = text ? "Included: " + text : "";
      node.hidden = !text;
    });
  }

  function updateVisibility() {
    const f = flags();
    document.querySelectorAll("[data-requires]").forEach((node) => {
      node.hidden = !f[node.dataset.requires];
    });
    $("match-other-wrap").hidden = val("matchFor") !== "Something else";
    const regions = val("region");
    $("region-other-wrap").hidden = !(Array.isArray(regions) && regions.includes("Other"));
    $("cs-offer-note").hidden = val("schoolOffers") !== "Yes";

    const blocks = [...document.querySelectorAll("#step-details .block")].filter((block) => !block.hidden);
    $("details-empty").hidden = blocks.length > 0;
    const nav = $("detail-nav");
    nav.replaceChildren();
    nav.hidden = blocks.length < 2;
    if (blocks.length > 1) {
      blocks.forEach((block) => {
        const button = el("button", "", block.dataset.short);
        button.type = "button";
        button.addEventListener("click", () => block.scrollIntoView({ block: "start" }));
        nav.append(button);
      });
    }

    const scopeText = $("scope-label-text");
    if (f.bid && !f.agreement) scopeText.textContent = "What should the quote include?";
    else if (f.both) scopeText.textContent = "Scope of work";
    else scopeText.textContent = "What is included and excluded?";
    updateContext();
  }

  function updateCalc() {
    const estimate = nets();
    $("net-a").textContent = estimate ? money(estimate.flat) : "—";
    $("net-b").textContent = estimate ? money(estimate.traditional) : "—";
    $("net-c").textContent = estimate ? money(estimate.unlisted) : "—";
    $("fee-saved").textContent = estimate
      ? "The $500 flat fee keeps about " + money(estimate.saved) + " compared with a 3% listing commission. Estimates only."
      : "Enter a sale price to compare nets. Estimates only.";
  }

  function updateAudit() {
    const all = [...document.querySelectorAll("input[name='audit']")];
    const done = all.filter((item) => item.checked).length;
    $("audit-score").textContent = done + " of " + all.length + " ready";
  }

  function updateProgress() {
    let pct;
    if (step === 4) pct = allErrors().length ? 80 : 100;
    else {
      const list = checksFor(step);
      const frac = list.length ? list.filter((item) => item.ok).length / list.length : 0;
      pct = Math.round((step / 4 + frac / 4) * 100);
    }
    $("bar-fill").style.width = pct + "%";
    $("bar").setAttribute("aria-valuenow", String(pct));
    $("step-kicker").textContent = "Step " + (step + 1) + " of 5 · " + STEPS[step];
    document.querySelectorAll("[data-goto]").forEach((button) => {
      const index = Number(button.dataset.goto);
      if (index === step) button.setAttribute("aria-current", "step");
      else button.removeAttribute("aria-current");
      const done = index < 4 && checksFor(index).every((item) => item.ok);
      button.classList.toggle("done", done && index !== step);
    });
  }

  function clearErrors() {
    document.querySelectorAll(".error").forEach((node) => {
      node.hidden = true;
      node.textContent = "";
    });
    document.querySelectorAll("[aria-invalid]").forEach((node) => node.removeAttribute("aria-invalid"));
    $("banner").hidden = true;
  }

  function focusId(id) {
    const node = $(id);
    if (!node) return;
    const target = node.matches("input, select, textarea, button, canvas")
      ? node
      : node.querySelector("input, select, textarea, canvas") || node;
    target.scrollIntoView({ block: "center" });
    if (target.focus) target.focus();
  }

  function reveal(errors) {
    const first = errors[0];
    const host = $(first.id);
    step = host ? Number(host.closest(".step").dataset.step) : step;
    paint({ focus: false });
    errors.forEach((err) => {
      const node = $(err.id);
      const message = $("error-" + err.id);
      if (node) node.setAttribute("aria-invalid", "true");
      if (message) {
        message.hidden = false;
        message.textContent = err.msg;
      }
    });
    $("banner").hidden = false;
    $("banner").textContent = errors.length === 1 ? first.msg : "Please fix " + errors.length + " items.";
    focusId(first.id);
    saveNow();
  }

  function paint(options) {
    const opts = options || {};
    document.querySelectorAll(".step").forEach((section) => {
      section.hidden = Number(section.dataset.step) !== step;
    });
    $("back").style.visibility = step === 0 ? "hidden" : "visible";
    $("back").disabled = step === 0;
    $("dock").hidden = step === 4;
    $("next").textContent = step === 3 ? "Review packet" : "Continue";
    clearErrors();
    updateProgress();
    if (step === 3) requestAnimationFrame(restoreCanvas);
    if (step === 4) renderReview();
    window.scrollTo(0, 0);
    if (opts.focus !== false) {
      const heading = document.querySelector('.step:not([hidden]) h2');
      if (heading) {
        heading.tabIndex = -1;
        heading.focus();
      }
    }
  }

  function restoreCanvas() {
    if (hasInk && storedSig) {
      const img = new Image();
      img.onload = () => {
        ctx.clearRect(0, 0, canvas.width, canvas.height);
        ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
        setInkStyle();
      };
      img.src = storedSig;
      return;
    }
    if (!hasInk) blankCanvas();
  }

  function go(target) {
    target = Math.max(0, Math.min(4, target));
    if (target === step) return;
    if (target > step) {
      const errors = [];
      for (let index = step; index < target; index += 1) errors.push(...validateStep(index));
      if (errors.length) {
        reveal(errors);
        return;
      }
    }
    step = target;
    paint();
    saveNow();
  }

  function next() {
    const errors = validateStep(step);
    if (errors.length) {
      reveal(errors);
      return;
    }
    if (step < 4) go(step + 1);
  }

  function collect() {
    const fields = {};
    const checks = {};
    form.querySelectorAll("input[name], select[name], textarea[name]").forEach((node) => {
      if (node.type === "checkbox") {
        if (!checks[node.name]) checks[node.name] = [];
        if (node.checked) checks[node.name].push(node.value);
      } else if (node.type === "radio") {
        if (node.checked) fields[node.name] = node.value;
      } else fields[node.name] = node.value;
    });
    Object.assign(fields, checks);
    return { version: 1, step, hasInk, signature: hasInk ? storedSig : "", fields };
  }

  function setSaveState(text) {
    $("save-state").textContent = text;
  }

  function saveNow() {
    if (mute) return;
    try {
      localStorage.setItem(KEY, JSON.stringify(collect()));
      setSaveState("Saved on this device");
    } catch (err) {
      setSaveState("This browser is not storing the draft. Download the JSON before you leave.");
    }
  }

  function scheduleSave() {
    clearTimeout(saveTimer);
    saveTimer = setTimeout(saveNow, 350);
  }

  function readDraft() {
    try {
      const raw = localStorage.getItem(KEY);
      if (!raw) return null;
      const data = JSON.parse(raw);
      if (!data || data.version !== 1 || !data.fields) return null;
      return data;
    } catch (err) {
      return null;
    }
  }

  function apply(data) {
    const fields = data.fields || {};
    form.querySelectorAll("input, select, textarea").forEach((node) => {
      if (!node.name) return;
      const value = fields[node.name];
      if (node.type === "checkbox") node.checked = Array.isArray(value) && value.includes(node.value);
      else if (node.type === "radio") node.checked = value === node.value;
      else if (typeof value === "string") node.value = value;
    });
    hasInk = !!(data.hasInk && data.signature);
    storedSig = hasInk ? data.signature : "";
    if (typeof fields.signerName === "string" && fields.signerName.trim()) $("signerName").dataset.touched = "1";
  }

  function onReset() {
    if (!window.confirm("Clear the saved draft on this device?")) return;
    clearTimeout(saveTimer);
    mute = true;
    form.reset();
    hasInk = false;
    storedSig = "";
    blankCanvas();
    delete $("signerName").dataset.touched;
    $("signatureDate").value = todayISO();
    step = 0;
    mute = false;
    try { localStorage.removeItem(KEY); } catch (err) { /* ignore */ }
    updateVisibility();
    updateCalc();
    updateAudit();
    paint();
    setSaveState("Draft cleared");
  }

  let toastTimer = 0;
  function toast(text) {
    const node = $("toast");
    node.textContent = text;
    node.hidden = false;
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => { node.hidden = true; }, 3200);
  }

  async function copyText(text) {
    try {
      await navigator.clipboard.writeText(text);
    } catch (err) {
      const area = document.createElement("textarea");
      area.value = text;
      area.setAttribute("readonly", "");
      area.style.position = "fixed";
      area.style.left = "-999px";
      document.body.append(area);
      area.select();
      document.execCommand("copy");
      area.remove();
    }
  }

  function mailto(full) {
    const subject = "OAN onboarding — " + (val("contactName") || "New client");
    let body = full;
    let href = "mailto:ownersadvocate20@gmail.com?subject=" + encodeURIComponent(subject) + "&body=" + encodeURIComponent(body);
    if (href.length > 1800) {
      body = full.slice(0, 900) + "\n\n[Message shortened. The full summary was copied — paste it here.]";
      href = "mailto:ownersadvocate20@gmail.com?subject=" + encodeURIComponent(subject) + "&body=" + encodeURIComponent(body);
    }
    return href;
  }

  async function sendToFormspree(fields) {
    if (!/^https:\/\/formspree\.io\/f\/[A-Za-z0-9]+$/.test(FORMSPREE_ENDPOINT)) {
      throw new Error("Formspree is not configured. Add your form URL to the formspree-endpoint meta tag.");
    }

    const body = new FormData();
    Object.entries(fields).forEach(([name, value]) => {
      if (value === undefined || value === null || value === "") return;
      if (typeof Blob !== "undefined" && value instanceof Blob) body.append(name, value, "signature.png");
      else body.append(name, String(value));
    });
    const response = await fetch(FORMSPREE_ENDPOINT, {
      method: "POST",
      headers: { Accept: "application/json" },
      body
    });
    let result = {};
    try {
      result = await response.json();
    } catch (error) {
      result = {};
    }
    if (!response.ok) {
      const details = Array.isArray(result.errors)
        ? result.errors.map((item) => item.message).filter(Boolean).join(" ")
        : "";
      throw new Error(details || "Formspree could not accept this submission (HTTP " + response.status + ").");
    }
    return result;
  }

  function setFormStatus(id, message, isError) {
    const status = $(id);
    status.textContent = message;
    status.classList.toggle("form-status-error", !!isError);
  }

  function onEdit(event) {
    if (mute) return;
    if (event.target.id === "contactName" && !$("signerName").dataset.touched) {
      $("signerName").value = event.target.value;
    }
    if (event.target.id === "signerName") $("signerName").dataset.touched = "1";
    updateVisibility();
    updateCalc();
    updateAudit();
    updateProgress();
    scheduleSave();
  }

  function bind() {
    $("next").addEventListener("click", next);
    $("back").addEventListener("click", () => go(step - 1));
    $("reset").addEventListener("click", onReset);
    $("edit-picks").addEventListener("click", () => go(1));
    $("clear-signature").addEventListener("click", () => {
      hasInk = false;
      storedSig = "";
      blankCanvas();
      scheduleSave();
      updateProgress();
    });
    document.querySelectorAll("[data-goto]").forEach((button) => {
      button.addEventListener("click", () => go(Number(button.dataset.goto)));
    });
    form.addEventListener("submit", (event) => event.preventDefault());
    form.addEventListener("input", onEdit);
    form.addEventListener("change", onEdit);
    form.addEventListener("wheel", (event) => {
      if (event.target.type === "number") event.target.blur();
    }, { passive: true });

    canvas.addEventListener("pointerdown", (event) => {
      drawing = true;
      canvas.setPointerCapture(event.pointerId);
      lastPoint = point(event);
      ctx.beginPath();
      ctx.moveTo(lastPoint.x, lastPoint.y);
      ctx.lineTo(lastPoint.x + 0.1, lastPoint.y + 0.1);
      ctx.stroke();
      hasInk = true;
    });
    canvas.addEventListener("pointermove", (event) => {
      if (!drawing) return;
      const nextPoint = point(event);
      ctx.beginPath();
      ctx.moveTo(lastPoint.x, lastPoint.y);
      ctx.lineTo(nextPoint.x, nextPoint.y);
      ctx.stroke();
      lastPoint = nextPoint;
    });
    const endDraw = () => {
      if (!drawing) return;
      drawing = false;
      storedSig = canvas.toDataURL("image/png");
      saveNow();
      updateProgress();
    };
    canvas.addEventListener("pointerup", endDraw);
    canvas.addEventListener("pointercancel", endDraw);

    $("btn-print").addEventListener("click", () => {
      const errors = allErrors();
      if (errors.length) { reveal(errors); return; }
      fillPacket($("print-packet"), "print");
      window.print();
    });
    $("btn-submit").addEventListener("click", async (event) => {
      const button = event.currentTarget;
      const errors = allErrors();
      if (errors.length) { reveal(errors); return; }
      button.disabled = true;
      setFormStatus("onboarding-status", "Submitting your packet…");
      try {
        const signatureImage = hasInk ? await (await fetch(storedSig)).blob() : "";
        await sendToFormspree({
          form_type: "client_onboarding",
          _subject: "OAN client onboarding — " + (val("contactName") || "New client"),
          _replyto: val("email"),
          name: val("contactName"),
          email: val("email"),
          phone: val("phone"),
          message: packetText(),
          signature_image: signatureImage
        });
        setFormStatus("onboarding-status", "Your onboarding packet was submitted to OAN.");
      } catch (error) {
        setFormStatus("onboarding-status", error.message || "The packet could not be submitted. Please try again.", true);
      } finally {
        button.disabled = false;
      }
    });
    $("btn-json").addEventListener("click", () => {
      const payload = {
        form: "OAN at Key Spot client onboarding",
        version: 1,
        exportedAt: new Date().toISOString(),
        sections: packetSections().map((section) => ({
          title: section.title,
          fields: Object.fromEntries(section.rows)
        })),
        signatureImage: hasInk ? storedSig : null
      };
      const blob = new Blob([JSON.stringify(payload, null, 2)], { type: "application/json" });
      const link = document.createElement("a");
      link.href = URL.createObjectURL(blob);
      link.download = "oan-onboarding-" + slug(val("contactName")) + "-" + todayISO() + ".json";
      document.body.append(link);
      link.click();
      link.remove();
      setTimeout(() => URL.revokeObjectURL(link.href), 1500);
    });
    $("btn-copy").addEventListener("click", async () => {
      await copyText(packetText());
      toast("Summary copied.");
    });
    $("btn-email").addEventListener("click", async () => {
      const errors = allErrors();
      if (errors.length) { reveal(errors); return; }
      const full = packetText();
      await copyText(full);
      toast("Summary copied. Paste it if the email is cut off.");
      window.location.href = mailto(full);
    });
    window.addEventListener("beforeprint", () => fillPacket($("print-packet"), "print"));

    const registrationForm = $("email-registration-form");
    registrationForm.addEventListener("submit", async (event) => {
      event.preventDefault();
      if (!registrationForm.reportValidity()) return;
      const button = registrationForm.querySelector('button[type="submit"]');
      const email = registrationForm.elements.namedItem("email").value.trim();
      button.disabled = true;
      setFormStatus("registration-status", "Registering your email…");
      try {
        await sendToFormspree({
          form_type: "email_registration",
          _subject: "OAN email updates registration",
          _replyto: email,
          name: registrationForm.elements.namedItem("name").value.trim(),
          email,
          email_consent: "yes"
        });
        registeredEmail = email;
        registrationForm.reset();
        setFormStatus("registration-status", "You’re registered for OAN email updates.");
      } catch (error) {
        setFormStatus("registration-status", error.message || "Registration could not be submitted. Please try again.", true);
      } finally {
        button.disabled = false;
      }
    });
  }

  function agentReply(question) {
    const text = question.toLowerCase();
    if (/retire|retirement|sell|exit|transition|succession/.test(text)) {
      return "Owner sale and retirement plan:\n1. Set a target exit date, desired retirement income, and the role you want after the transition.\n2. Organize financial statements, contracts, assets, operating processes, and customer concentration; seek an independent valuation.\n3. Compare a sale, succession, and gradual transition with qualified legal, tax, and financial advisors, then build a timeline to reduce dependence on you.";
    }
    if (/home.?based business|home business/.test(text)) {
      return "Home-based business startup plan:\n1. Define one offer, a target customer, and a low-cost way to test demand.\n2. Check local home-occupation rules, insurance, and business registration requirements with qualified professionals.\n3. Set a startup budget and 90-day cash-flow target, run a small pilot, and review results weekly.";
    }
    if (/business|company|startup|sba|small owner|entrepreneur/.test(text)) {
      return "For business ownership, begin with the customer problem, a simple financial plan, and the legal/operational structure that fits. We can help clarify readiness, funding options, bids, and a 3-year projection before you move forward.";
    }
    if (/home|house|property|mortgage|buy/.test(text)) {
      return "For homeownership, start with a realistic budget, a mortgage pre-approval, and a list of must-have features. We can help you compare readiness, grants, property options, and next steps before you make an offer.";
    }
    if (/grant|fund|loan|finance|money/.test(text)) {
      return "Start by separating grants, loans, and personal capital. Review eligibility, total project cost, repayment terms, and deadlines before applying. Our onboarding sections can help organize grants or SBA planning.";
    }
    if (/hello|hi\b|help/.test(text)) {
      return "I can help with homeowner readiness, buying or selling property, starting or growing a business, funding, and planning an ownership transition or retirement.";
    }
    return "A good first step is to define your goal, budget, timeline, and the decision you need to make. You can also call (513) 268-6965 or email ownersadvocate20@gmail.com for personalized guidance.";
  }

  function bindChat() {
    const launcher = $("owner-chat-launcher");
    const panel = $("owner-chat-panel");
    const close = $("owner-chat-close");
    const form = $("owner-chat-form");
    const input = $("owner-chat-input");
    const messages = $("owner-chat-messages");

    function setChatOpen(open) {
      $("owner-chat").classList.toggle("owner-chat-open", open);
      panel.hidden = !open;
      panel.setAttribute("aria-hidden", String(!open));
      launcher.setAttribute("aria-expanded", String(open));
      if (open) setTimeout(() => input.focus(), 0);
    }

    function addMessage(text, role, question) {
      const message = document.createElement("div");
      message.className = "chat-message " + role;
      const paragraph = document.createElement("p");
      paragraph.textContent = text;
      message.append(paragraph);
      if (role === "agent") {
        const sendButton = el("button", "chat-send-copy", "Send copy to OAN");
        const status = el("span", "chat-copy-status");
        status.setAttribute("role", "status");
        status.setAttribute("aria-live", "polite");
        sendButton.addEventListener("click", async () => {
          sendButton.disabled = true;
          status.textContent = "Sending…";
          try {
            await sendToFormspree({
              form_type: "owner_advocate_response",
              _subject: "Owner Advocate response copy",
              email: registeredEmail,
              user_question: question || "",
              ownership_plan: text
            });
            status.textContent = "A copy was sent to OAN.";
          } catch (error) {
            status.textContent = error.message || "The copy could not be sent. Please try again.";
            sendButton.disabled = false;
          }
        });
        message.append(sendButton, status);
      }
      messages.append(message);
      messages.scrollTop = messages.scrollHeight;
    }

    function ask(question) {
      const clean = question.trim();
      if (!clean) return;
      addMessage(clean, "user");
      input.value = "";
      setTimeout(() => addMessage(agentReply(clean), "agent", clean), 180);
    }

    launcher.addEventListener("click", () => setChatOpen(panel.hidden));
    close.addEventListener("click", () => {
      setChatOpen(false);
      launcher.focus();
    });
    form.addEventListener("submit", (event) => {
      event.preventDefault();
      ask(input.value);
    });
    document.querySelectorAll("[data-chat-question]").forEach((button) => {
      button.addEventListener("click", () => ask(button.dataset.chatQuestion));
    });
  }

  function init() {
    bind();
    bindChat();
    blankCanvas();
    const data = readDraft();
    mute = true;
    if (data) {
      apply(data);
      if (Number.isInteger(data.step)) step = Math.max(0, Math.min(4, data.step));
    }
    if (!val("signatureDate")) $("signatureDate").value = todayISO();
    if (!$("signerName").dataset.touched && !val("signerName") && val("contactName")) {
      $("signerName").value = val("contactName");
    }
    mute = false;
    updateVisibility();
    updateCalc();
    updateAudit();
    paint();
    if (data) setSaveState("Draft restored");
  }

  init();
})();
