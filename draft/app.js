(() => {
  "use strict";

  const rules = window.DRAFT_RULES;
  const roster = (window.DRAFT_HEROES ?? []).sort((a, b) => a.name.localeCompare(b.name, "vi"));
  const heroesById = new Map(roster.map(hero => [hero.id, hero]));
  const lanePools = window.AOV_LANE_POOLS;
  const roleIcons = { 28: "dau-si", 29: "phap-su", 30: "tro-thu", 31: "do-don", 32: "sat-thu", 33: "xa-thu" };
  const laneIcons = {
    "": "all", "Tà Thần": "slayer", "Đi rừng": "jungle", "Đường giữa": "mid",
    "Trợ thủ": "support", "Xạ thủ": "dragon",
  };
  const filterIcon = id => '<img class="filter-icon" alt="" src="./icons/' + id + '.png">';
  const $ = id => document.getElementById(id);
  const isRank = new URLSearchParams(location.search).get("mode") === "rank";
  const storeKey = isRank ? "aov-rank-draft-v1" : "aov-draft-desk-v1";
  const perspectiveKey = storeKey + "-perspective";
  const sideLabel = { blue: "Xanh", red: "Đỏ" };
  const actionLabel = { ban: "cấm", pick: "chọn" };
  const allowedViews = ["draft", "history", "rules"];
  const form = $("settings-form");
  const input = name => form.elements.namedItem(name);
  const nameOf = team => rules.nameOf(state.settings, team);
  const heroLabel = hero => hero.variant ? hero.name + " " + hero.variant : hero.name;
  const nameFor = id => heroesById.has(id) ? heroLabel(heroesById.get(id)) : id;
  const norm = value => value.toLowerCase().normalize("NFD").replace(/\p{Diacritic}/gu, "").replace(/đ/g, "d");
  const escapeHtml = value => String(value).replace(/[&<>"']/g, char => {
    return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[char];
  });

  let state = isRank ? rules.start({ ...structuredClone(rules.defaults), format: 1, mode: "rank", alternate: false }) : rules.start();
  let clock = initialClock();
  let selection = [];
  let pendingPair;
  let renderedPairs = [];
  let opponentOnly = false;
  let opponentSelection = [];
  const opponentHas = id => opponentSelection.some(other =>
    rules.heroKey(state.settings, other) === rules.heroKey(state.settings, id));
  let role = "";
  let lane = "";
  let restrictions = new Set();
  let dialogReturn;
  let storageIssue = "";

  function initialClock() {
    return { remaining: state.settings.seconds * 1000, deadline: null };
  }

  function applyPerspective(side) {
    const left = side === "red" ? "red" : "blue";
    const right = left === "red" ? "blue" : "red";
    const view = $("view-draft");
    view.dataset.perspective = left;
    $("draft-perspective").value = left;
    const pool = view.querySelector(".pool");
    pool.before($("team-" + left));
    pool.after($("team-" + right));
    const status = view.querySelector(".turn-status");
    status.before($("match-" + left).parentElement);
    status.after($("match-" + right).parentElement);
  }

  function restore() {
    try {
      const saved = JSON.parse(localStorage.getItem(storeKey) || "null");
      if (!saved) return;
      if (!saved.state?.games?.length || !saved.state.settings) throw Error("invalid state");
      state = saved.state;
      if (isRank && state.games[0].skipBansFrom === undefined && state.games[0].turns[0]?.ids.length === 1) {
        const game = state.games[0];
        const bans = game.turns.filter(entry => entry.kind === "ban");
        if (bans.length === 10) {
          game.turns = ["blue", "red"].map(side => ({
            kind: "ban", side, ids: bans.filter(entry => entry.side === side).flatMap(entry => entry.ids),
          })).concat(game.turns.filter(entry => entry.kind === "pick"));
          delete state.settings.legacyRankBans;
        } else {
          state.settings.legacyRankBans = true;
        }
      }
      if (state.settings.mode === "rank") state.games.forEach(rules.mergeLegacyRankPair);
      clock = saved.clock ?? initialClock();
    } catch {
      storageIssue = "Không thể đọc dữ liệu lưu trên trình duyệt. Bàn draft đã mở ở trạng thái mặc định.";
    }
  }

  function save() {
    try {
      localStorage.setItem(storeKey, JSON.stringify({ state, clock }));
    } catch {
      storageIssue = "Trình duyệt chưa lưu được series này. Hãy xuất JSON để giữ lại dữ liệu.";
    }
  }

  function tell(message) {
    $("notice").textContent = [message, storageIssue].filter(Boolean).join(" ");
  }

  function route() {
    const [hash, raw] = location.hash.slice(1).split("?", 2);
    const params = new URLSearchParams(raw);
    return { view: allowedViews.includes(hash) ? hash : "draft", params };
  }

  function renderRoute() {
    const { view, params } = route();
    for (const page of allowedViews) {
      $("view-" + page).hidden = page !== view;
      const link = document.querySelector('a[data-view="' + page + '"]');
      if (page === view) link.setAttribute("aria-current", "page");
      else link.removeAttribute("aria-current");
    }
    if (view === "draft") {
      $("search").value = params.get("q") || "";
      $("available").checked = params.get("available") === "1";
      role = rules.roles.has(Number(params.get("role"))) ? params.get("role") : "";
      lane = Object.hasOwn(lanePools, params.get("lane")) ? params.get("lane") : "";

    }
    render();
  }

  function saveFilters() {
    const params = new URLSearchParams();
    if ($("search").value) params.set("q", $("search").value);
    if (role) params.set("role", role);
    if (lane) params.set("lane", lane);
    if ($("available").checked) params.set("available", "1");
    const query = params.toString();
    history.replaceState(null, "", "#draft" + (query ? "?" + query : ""));
  }

  function portrait(hero, loading = "lazy") {
    const mark = '<span class="image-fallback" aria-hidden="true">' + escapeHtml(hero.name[0]) + '</span>';
    if (!hero?.image) return mark;
    return mark + '<img src="' + escapeHtml(hero.image) + '" width="200" height="200" alt="" loading="' + loading + '" decoding="async">';
  }

  function slot(id, index, current, concealed) {
    if (concealed) return '<li class="slot concealed"><span class="slot-index" aria-hidden="true">◆</span><span class="slot-label">Đã ẩn</span></li>';
    if (!id) {
      return '<li class="slot empty' + (current ? " current" : "") + '"><span class="slot-index">' +
        String(index + 1).padStart(2, "0") + '</span><span class="slot-label">Chưa có tướng</span></li>';
    }
    const hero = heroesById.get(id);
    const name = escapeHtml(nameFor(id));
    return '<li class="slot filled' + (current ? " current" : "") + '" title="' + name + '"><span class="slot-art">' +
      (hero ? portrait(hero, "eager") : "") + '</span><span class="slot-label">' + name + '</span></li>';
  }

  function renderTeam(game, side, turn, hiddenDraft) {
    const live = scannedDraft?.some(row => row.confirmed);
    const scanSide = side === $("draft-perspective").value ? "blue" : "red";
    const team = rules.onSide(game, side);
    const active = turn?.side === side;
    const settings = state.settings;
    const hidePicks = hiddenDraft && Boolean(turn) && !active;
    const teamName = escapeHtml(nameOf(team));
    const committed = game.turns.filter(row => row.side === side);
    const groups = hiddenDraft && !live ? ["pick"] : ["ban", "pick"];
    const slots = groups.map(kind => {
      const count = kind === "ban" && !isRank && !live ? 4 : 5;
      if (live) {
        const rows = scannedDraft.filter(row => row.confirmed && row.side === scanSide && row.kind === kind);
        const bySlot = new Map(rows.map(row => [row.index, row.id]));
        return '<div class="slot-group ' + kind + '"><div class="slot-head"><h3>' +
          (kind === "ban" ? "Lượt cấm" : "Lượt chọn") + '</h3><span>' + rows.length + '/' + count +
          '</span></div><ol class="slot-list">' +
          Array.from({ length: count }, (_, i) => slot(bySlot.get(i), i, false, false)).join("") + '</ol></div>';
      }
      const ids = committed.filter(row => row.kind === kind).flatMap(row => row.ids);
      const concealed = hidePicks && kind === "pick" && ids.length > 0;
      const highlight = active && turn.kind === kind;
      const visibleSelected = highlight ? selection : [];
      const items = Array.from({ length: count }, (_, i) => {
        const current = highlight && i >= ids.length && i < ids.length + turn.count;
        return slot(ids[i] ?? visibleSelected[i - ids.length], i, current, concealed);
      });
      return '<div class="slot-group ' + kind + '"><div class="slot-head"><h3>' +
        (kind === "ban" ? "Lượt cấm" : "Lượt chọn") + '</h3><span>' + ids.length + '/' + count +
        '</span></div><ol class="slot-list">' + items.join("") + '</ol></div>';
    }).join("");
    const used = rules.usedBy(state, team).size;
    $("team-" + side).innerHTML = '<div class="team-head' + (active ? " active-side" : "") +
      '"><div><span>Bên ' + sideLabel[side].toLowerCase() + '</span><h2>' + teamName +
      '</h2></div><span class="side-icon" aria-hidden="true"></span></div>' + slots +
      '<p class="team-foot">' + (live ? "Tự điền từ vùng game" : settings.mode === "global" ? used + " tướng đã dùng" : "Kho tướng theo từng ván") + '</p>';
  }

  let featuredHeroes = new Map();

  function renderRoster(turn = rules.activeTurn(state)) {
    const keyword = norm($("search").value.trim());
    const onlyAvailable = $("available").checked;
    const reasonFor = opponentOnly ? () => "" : rules.eligibility(state, turn, true);
    const pool = opponentOnly ? undefined : lanePools[lane];
    const rosterFiltered = roster.filter(hero => {
      return (!role || hero.roles.includes(Number(role))) && norm(heroLabel(hero)).includes(keyword)
        && (!pool || pool.main.has(hero.id) || pool.extra.has(hero.id))
        && (!onlyAvailable || !turn || !reasonFor(hero.id));
    });
    const roleOptions = [["", "Tất cả"], ...rules.roles];
    for (const button of $("lane-filter").children) {
      button.setAttribute("aria-pressed", button.dataset.lane === lane);
    }
    $("roles").innerHTML = roleOptions.map(([id, label]) => {
      return '<button type="button" data-role="' + id + '" aria-pressed="' + (String(id) === role) +
        '">' + filterIcon(id ? roleIcons[id] : "lane-all") + label + '</button>';
    }).join("");
    $("pool-count").textContent = rosterFiltered.length === roster.length
      ? roster.length + " mục tướng"
      : rosterFiltered.length + " / " + roster.length + " mục tướng";
    const grid = $("heroes");
    const scrollTop = grid.scrollTop;
    const hadFocus = document.activeElement?.dataset.hero;
    if (!roster.length) {
      grid.innerHTML = '<p class="pool-empty">Không tải được danh mục tướng. Hãy tải lại trang.</p>';
    } else if (!rosterFiltered.length) {
      grid.innerHTML = '<p class="pool-empty">Không có tướng phù hợp. Thử đổi bộ lọc hoặc từ khóa.</p>';
    } else {
      const tile = hero => {
        const reason = reasonFor(hero.id);
        const selected = (opponentOnly ? opponentSelection : selection).includes(hero.id);
        const recommendation = !reason && featuredHeroes.get(hero.id);
        const status = reason && turn ? '<span class="hero-status" aria-hidden="true">×</span>' :
          recommendation ? '<span class="hero-recommendation" aria-hidden="true">' + recommendation + '</span>' : "";
        const roles = hero.roles.map(id => rules.roles.get(id)).filter(Boolean).join(", ");
        const label = [heroLabel(hero), hero.variant ? "" : roles, turn && reason,
          recommendation && "Gợi ý " + recommendation].filter(Boolean).join(", ");
        return '<button type="button" class="hero-tile' + (reason && turn ? " unavailable" : "") +
          (recommendation ? " recommended" : "") +
          '" data-hero="' + escapeHtml(hero.id) + '" aria-label="' + escapeHtml(label) +
          '" title="' + escapeHtml(label) + '" aria-pressed="' + selected + '" aria-disabled="' + Boolean(reason) +
          '"><span class="hero-art">' + portrait(hero) + status + '</span><span class="hero-name">' +
          escapeHtml(heroLabel(hero)) + '</span></button>';
      };
      if (pool) {
        grid.innerHTML = [[pool.main, "Tướng chính"], [pool.extra, "Tướng bổ sung cho đường"]].map(([ids, title]) => {
          const heroes = rosterFiltered.filter(hero => ids.has(hero.id));
          return heroes.length ? '<h3 class="hero-group-heading">' + title + ' <span>' + heroes.length +
            '</span></h3>' + heroes.map(tile).join("") : "";
        }).join("");
      } else {
        grid.innerHTML = rosterFiltered.map(tile).join("");
      }
    }
    grid.scrollTop = scrollTop;
    if (hadFocus) grid.querySelector('[data-hero="' + CSS.escape(hadFocus) + '"]')?.focus({ preventScroll: true });
  }

  const laneCounterRows = Object.entries(window.DRAFT_COUNTERS.lanes).flatMap(([lane, sourceHeroes]) => {
    const contributed = window.DRAFT_COUNTERS.contributed?.[lane] ?? {};
    const heroes = { ...sourceHeroes };
    for (const [target, ids] of Object.entries(contributed)) {
      const [good, bad] = heroes[target] ?? [[], []];
      heroes[target] = [[...new Set([...good, ...ids])], bad];
    }
    const targets = new Set(Object.keys(heroes));
    for (const pairs of Object.values(heroes)) for (const id of pairs.flat()) targets.add(id);
    if (lane === "Trợ thủ") for (const id of Object.keys(window.DRAFT_COUNTERS.mechanics)) targets.add(id);
    return [...targets].map(target => {
      const direct = heroes[target] ?? [[], []];
      const pairs = direct.map(ids => [...ids]);
      const reverse = [new Set(), new Set()];
      for (const [other, [good, bad]] of Object.entries(heroes)) {
        if (good.includes(target)) reverse[1].add(other);
        if (bad.includes(target)) reverse[0].add(other);
      }
      for (const [index, matches] of reverse.entries()) {
        for (const id of matches) {
          if (!direct.some(ids => ids.includes(id)) && !reverse[1 - index].has(id)) pairs[index].push(id);
        }
      }
      const tips = lane === "Trợ thủ" ? window.DRAFT_COUNTERS.mechanics[target] ?? {} : {};
      for (const id of Object.keys(tips)) if (!pairs.some(ids => ids.includes(id))) pairs[0].push(id);
      return { lane, target, pairs, direct, tips, contributed, key: lane + "|" + target };
    }).sort((a, b) => nameFor(a.target).localeCompare(nameFor(b.target), "vi"));
  });
  const tactics = window.DRAFT_COUNTER_TACTICS;
  const referenceRows = roster.filter(({ id }) => Object.hasOwn(tactics, id)).map(({ id }) => {
    const tips = tactics[id];
    return { target: id, lane: "Tham khảo chung", key: "reference|" + id,
      pairs: [Object.keys(tips), []], direct: [[], []], tips, tactical: true };
  });
  const { tierFor: weightedTierFor, counters: vietnamRows, risks: vietnamRisks, partners: vietnamPartners, profiles: vietnamProfiles, equipment: vietnamEquipment, enchantments: vietnamEnchantments } = window.DRAFT_VIETNAM_META;
  const tierFor = (id, lanes) => weightedTierFor(id, lanes, isRank ? 3 : 2);
  const counterRows = [...laneCounterRows, ...vietnamRows, ...referenceRows];

  const positions = Object.keys(lanePools);
  const fitsLane = (id, position) => lanePools[position].main.has(id) || lanePools[position].extra.has(id);
  const favoriteKey = "aov-draft-favorites-v1";
  let favoriteMode = "all";
  let favorites = {};
  try {
    const saved = JSON.parse(localStorage.getItem(favoriteKey));
    favorites = Object.fromEntries(positions.map(position => [position,
      Array.isArray(saved?.lanes?.[position]) ? saved.lanes[position].filter(id => heroesById.has(id) && fitsLane(id, position)) : []]));
    if (["prefer", "only"].includes(saved?.mode)) favoriteMode = saved.mode;
  } catch { /* A blocked storage API still permits session use. */ }
  let pro;
  let esportsSnapshot;
  let esportsView;
  let viewedGames = [];
  let evidenceByHero = new Map();

  function renderFavorites(changeLane = false) {
    const position = $("favorite-lane").value;
    const list = favorites[position] ?? [];
    const select = $("favorite-hero");
    if (changeLane) select.innerHTML = roster.filter(({ id }) => fitsLane(id, position)).map(({ id }) =>
      '<option value="' + escapeHtml(id) + '">' + escapeHtml(nameFor(id)) + '</option>').join("");
    $("favorite-toggle").textContent = list.includes(select.value) ? "Bỏ khỏi tướng tủ" : "Thêm tướng tủ";
    $("favorite-list").textContent = list.length ? list.map(nameFor).join(", ") : "Chưa có tướng tủ ở đường này.";
  }

  function saveFavorites() {
    try { localStorage.setItem(favoriteKey, JSON.stringify({ mode: favoriteMode, lanes: favorites })); }
    catch { tell("Trình duyệt chưa cho lưu tướng tủ. Bạn vẫn có thể dùng trong phiên này."); }
  }

  function gamesSummary({ kind, other, rows, wins }) {
    const context = kind === "with" ? "Cùng " + nameFor(other) :
      kind === "against" ? "Gặp " + nameFor(other) : "Được chọn ở giải";
    return context + " · " + wins + " thắng / " + rows.length + " ván";
  }

  function updateEsportsView() {
    const region = $("esports-region").value;
    const league = $("esports-league");
    const previous = league.value;
    const from = $("esports-from").value;
    const to = $("esports-to").value;
    const archive = esportsSnapshot.archive ?? esportsSnapshot.games;
    const regional = archive.filter(game => !region || game.region === region);
    const leagues = [...new Set(regional.map(game => game.league))].sort();
    league.innerHTML = '<option value="">Tất cả</option>' + leagues.map(name =>
      '<option value="' + escapeHtml(name) + '">' + escapeHtml(name) + '</option>').join("");
    if (leagues.includes(previous)) league.value = previous;
    viewedGames = region || league.value || from || to ? regional.filter(game =>
      (!league.value || game.league === league.value) && (!from || game.date >= from) && (!to || game.date <= to)) :
      archive;
    esportsView = viewedGames === archive ? pro : window.DRAFT_ESPORTS(viewedGames);
    $("esports-filter-note").textContent = from && to && from > to ? "Ngày bắt đầu phải trước hoặc bằng ngày kết thúc." :
      (viewedGames.length ? viewedGames.length + " ván trong phạm vi đang xem." : "Không có ván trong phạm vi đang xem.");
    if (route().view === "draft") renderDraft();
  }

  function renderBanSuggestions(turn, picks, planned) {
    const reason = rules.eligibility(state, turn);
    const threats = new Map();
    const conflicting = new Map();
    for (const { target, pairs, tactical } of counterRows) {
      if (tactical) continue;
      for (const ally of new Set([...picks, ...(planned ? [planned] : [])])) {
        const add = (map, id, victim) => {
          if (!map.has(id)) map.set(id, new Set());
          map.get(id).add(victim);
        };
        if (target === ally) {
          for (const id of pairs[0]) add(threats, id, ally);
          for (const id of pairs[1]) add(conflicting, id, ally);
        } else {
          if (pairs[1].includes(ally)) add(threats, target, ally);
          if (pairs[0].includes(ally)) add(conflicting, target, ally);
        }
      }
    }
    const choices = roster.filter(({ id }) => !reason(id) && (!planned ||
      rules.heroKey(state.settings, id) !== rules.heroKey(state.settings, planned))).map(({ id }) => ({
      id, bans: pro?.banScores.get(id) ?? 0, shownBans: esportsView?.bans.get(id) ?? 0, tier: tierFor(id)?.weight ?? 0,
      against: [...(threats.get(id) ?? [])].filter(ally => !conflicting.get(id)?.has(ally)),
    })).filter(entry => entry.against.length || (!isRank && entry.bans) || entry.tier > 0);
    choices.sort((a, b) => b.against.length - a.against.length ||
      Number(b.against.includes(planned)) - Number(a.against.includes(planned)) ||
      (isRank ? 0 : b.bans - a.bans) || b.tier - a.tier || nameFor(a.id).localeCompare(nameFor(b.id), "vi"));
    return choices.length ? '<h4>Gợi ý cấm</h4><div class="counter-cards">' + choices.slice(0, 3).map(entry =>
      '<button type="button" class="counter-card" data-counter-pick="' + escapeHtml(entry.id) +
      '" aria-pressed="' + selection.includes(entry.id) + '"><span class="counter-avatar">' +
      portrait(heroesById.get(entry.id)) + '</span>' +
      '<span class="counter-copy"><strong>' + escapeHtml(nameFor(entry.id)) + '</strong><span>' +
      (entry.against.length ? 'Gây khó cho ' + escapeHtml(entry.against.map(id =>
        nameFor(id) + (id === planned ? " (định chơi)" : "")).join(", ")) :
        !isRank && entry.bans ? 'Ưu tiên cấm ở giải' : 'Ưu tiên theo tier chung') + '</span>' +
      (esportsView?.total && (entry.shownBans || entry.bans) ? '<span>Bị cấm ' + entry.shownBans + '/' +
        esportsView.total + ' ván đang xem</span>' : '') +
      '</span></button>').join("") + '</div>' : '';
  }

  function assignLineup(ids, pins) {
    const pinned = {};
    let occupied = 0;
    for (const [index, position] of positions.entries()) {
      const id = pins?.[position];
      if (!ids.includes(id) || !fitsLane(id, position) || Object.values(pinned).includes(id)) continue;
      pinned[position] = id;
      occupied |= 1 << index;
    }
    // Keep the best assignment for each set of occupied lanes.
    let assignments = new Map([[occupied, { score: 0, byLane: pinned }]]);
    for (const id of ids.filter(id => !Object.values(pinned).includes(id))) {
      const next = new Map(assignments);
      for (const [mask, assignment] of assignments) {
        for (const [index, position] of positions.entries()) {
          const bit = 1 << index;
          if (mask & bit || !fitsLane(id, position)) continue;
          const tier = tierFor(id, [position])?.weight ?? 0;
          const score = assignment.score + (lanePools[position].main.has(id) ? 7 : 6) + .05 * tier;
          if (score > (next.get(mask | bit)?.score ?? 0)) {
            next.set(mask | bit, { score, byLane: { ...assignment.byLane, [position]: id } });
          }
        }
      }
      assignments = next;
    }
    return [...assignments.values()].reduce((best, entry) => entry.score > best.score ? entry : best).byLane;
  }

  function featuredByLane(recommendations) {
    const byLane = new Map();
    function place(entry, visited) {
      for (const position of entry.fitLanes) {
        if (visited.has(position)) continue;
        visited.add(position);
        const previous = byLane.get(position);
        if (!previous || place(previous, visited)) {
          byLane.set(position, entry);
          return true;
        }
      }
      return false;
    }
    for (const entry of recommendations) {
      place(entry, new Set());
      if (byLane.size === 3) break;
    }
    return new Map([...byLane].map(([position, entry]) => [entry.id, position]));
  }

  let suggestedLane = "";
  let lineupSide;
  let lineupPicks = [];

  function renderLineup(picks, assigned, side, team, active, pins) {
    const current = $("counter-lineup");
    lineupPicks = picks;
    lineupSide = side;
    $("lineup-pin-panel").hidden = opponentOnly || !picks.length;
    $("lineup-pins").innerHTML = opponentOnly ? "" : picks.map(id =>
      '<label>' + escapeHtml(nameFor(id)) + '<select data-pin-hero="' + escapeHtml(id) +
      '"><option value="">Tự xếp</option>' + positions.filter(position => fitsLane(id, position)).map(position =>
        '<option value="' + escapeHtml(position) + '"' + (pins?.[position] === id ? " selected" : "") +
        (pins?.[position] && pins[position] !== id && picks.includes(pins[position]) ? " disabled" : "") + '>' +
        escapeHtml(lanePools[position].label) + '</option>').join("") + '</select></label>').join("");
    const focused = current.contains(document.activeElement) ? document.activeElement.dataset.suggestLane : undefined;
    if (opponentOnly) {
      current.innerHTML = '<div class="lineup-head"><h4>Đường của bạn</h4></div><div class="role-bar" role="group" aria-label="Đường của bạn">' +
        positions.map(position => '<button type="button" data-suggest-lane="' + escapeHtml(position) +
          '" aria-pressed="' + (suggestedLane === position) + '">' + filterIcon("lane-" + laneIcons[position]) +
          escapeHtml(lanePools[position].label) + '</button>').join("") + '</div>';
      if (focused) current.querySelector('[data-suggest-lane="' + CSS.escape(focused) + '"]')?.focus({ preventScroll: true });
      return;
    }
    const filled = Object.values(assigned);
    const unassigned = picks.filter(id => !filled.includes(id));
    current.innerHTML = '<div class="lineup-head"><h4>Vị trí đội ' + escapeHtml(team) + '</h4><span>' +
      filled.length + '/5 vị trí · Dự kiến theo tướng đã chốt</span></div><ul class="lineup-grid">' +
      positions.map(position => {
        const id = assigned[position];
        const label = lanePools[position].label;
        const title = filterIcon("lane-" + laneIcons[position]) + '<strong>' + escapeHtml(label) + '</strong>';
        if (id) return '<li class="lineup-filled">' + title + '<span>' + escapeHtml(nameFor(id)) +
          (pins?.[position] === id ? " · Đã ghim" : "") + '</span></li>';
        const empty = title + '<span>Thiếu tướng</span>';
        return active ? '<li><button type="button" class="lineup-missing" data-suggest-lane="' +
          escapeHtml(position) + '" aria-pressed="' + (suggestedLane === position) + '">' + empty +
          '</button></li>' : '<li class="lineup-missing">' + empty + '</li>';
      }).join("") + '</ul>' + (unassigned.length ? '<p class="counter-note">Chưa xếp được vị trí cho ' +
        escapeHtml(unassigned.map(nameFor).join(", ")) + '.</p>' : "");
    if (focused) current.querySelector('[data-suggest-lane="' + CSS.escape(focused) + '"]')?.focus({ preventScroll: true });
  }

  function pairSynergy(a, aLane, b, bLane, allies, opponents) {
    const positions = { ...allies, [aLane]: a, [bLane]: b };
    const combo = window.DRAFT_TEAM_COMBOS.find(({ heroes, threats = [] }) =>
      heroes[a] === aLane && heroes[b] === bLane &&
      Object.entries(heroes).every(([id, lane]) => positions[lane] === id) &&
      !threats.some(id => opponents.has(id)));
    const partner = vietnamPartners.some(({ hero, lane, ally }) =>
      (hero === a && lane === aLane && ally === b) || (hero === b && lane === bLane && ally === a));
    const evidence = pro?.record(a, "with", b);
    return {
      points: (combo ? 2 : partner ? 0.75 : 0) + (!isRank && evidence ? pro.adjustment([evidence]) : 0),
      note: combo?.plan ?? (partner ? "Có dữ liệu phối hợp từ AOV Update VN." :
        evidence?.rows.length ? gamesSummary(evidence) : "Lấp hai đường còn thiếu."),
    };
  }

  let scannedDraft = null;
  document.addEventListener("draft-scan", event => {
    scannedDraft = event.detail;
    renderDraft();
  });

  let toolKey = "", speedData, pieces = [], arrows = [], arrowStart, drawing = false;
  const board = $("tactic-map");
  function paintMap() {
    const c = board.getContext("2d");
    c.fillStyle = "#19342d"; c.fillRect(0,0,640,400);
    const line = (points,color,width) => {
      c.beginPath(); points.forEach(([x,y],i) => i ? c.lineTo(x,y) : c.moveTo(x,y));
      c.strokeStyle=color; c.lineWidth=width; c.stroke();
    };
    line([[0,0],[640,400]],"#31586d",25);
    for (const bend of [[45,40],[320,200],[595,360]]) line([[45,360],bend,[595,40]],"#544f40",13);
    for(const [a,b] of arrows) {
      line([a,b],"#ffe68a",3);
      const angle=Math.atan2(b[1]-a[1],b[0]-a[0]);
      for(const d of [-0.5,0.5]) line([b,[b[0]-12*Math.cos(angle+d),b[1]-12*Math.sin(angle+d)]],"#ffe68a",3);
    }
    c.font="bold 14px sans-serif"; c.textAlign="center";
    for(const p of pieces) {
      c.fillStyle=p.team ? "#973b4a":"#22629a"; c.fillRect(p.x-46,p.y-12,92,24);
      c.fillStyle="white"; c.fillText(nameFor(p.id),p.x,p.y+5,88);
    }
  }
  function resetMap() {
    arrows=[]; drawing=false; arrowStart=null;
    pieces.forEach((p,i)=>{p.x=p.team?520:120;p.y=40+66*pieces.slice(0,i).filter(x=>x.team===p.team).length;});
    $("map-help").textContent="Chọn tướng rồi bấm điểm đến trên sơ đồ."; paintMap();
  }
  $("map-reset").onclick=resetMap;
  $("map-arrow").onclick=()=>{drawing=true;arrowStart=null;$("map-help").textContent="Bấm điểm đầu rồi điểm cuối của mũi tên.";};
  board.onclick=e=>{
    const r=board.getBoundingClientRect(), point=[(e.clientX-r.left)*640/r.width,(e.clientY-r.top)*400/r.height];
    if(drawing) {
      if(!arrowStart){arrowStart=point;return;}
      arrows.push([arrowStart,point]);drawing=false;arrowStart=null;
      $("map-help").textContent="Đã vẽ hướng di chuyển.";
    } else {
      const piece=pieces[Number($("map-piece").value)];if(!piece)return;
      piece.x=Math.max(46,Math.min(594,point[0]));piece.y=Math.max(12,Math.min(388,point[1]));
    }
    paintMap();
  };
  function showSpeed() {
    const model=speedData?.models.find(m=>m.id===$("speed-form").selectedOptions[0]?.dataset.model);
    const now=$("speed-now").valueAsNumber, after=now+$("speed-change").valueAsNumber;
    if(!model || ![now,after].every(v=>v>=0 && v<=200)){
      $("speed-result").textContent="Chọn dạng đánh có dữ liệu và nhập tổng tốc đánh từ 0 đến 200%.";return;
    }
    const rows=Object.values(model.rows).sort((a,b)=>a[0]-b[0]);
    const rate=v=>rows.filter(row=>row[0]<=v).at(-1)?.[1];
    const next=rows.find(row=>row[0]>after);
    $("speed-result").textContent=rate(now)+" → "+rate(after)+" đòn/giây. "+(next?"Mốc kế tiếp "+next[0]+"%.":"Đã đạt mốc cuối bảng.");
  }
  function speedOptions(){
    if(!speedData)return;
    const names=pieces.map(p=>nameFor(p.id).toLocaleLowerCase());
    const options=speedData.groups.flatMap(g=>g.heroes.map(name=>({name,model:g.id})));
    options.sort((a,b)=>Number(names.some(n=>b.name.toLowerCase().startsWith(n)))-Number(names.some(n=>a.name.toLowerCase().startsWith(n))));
    $("speed-form").replaceChildren(...options.map(({name,model})=>{const o=new Option(name,name);o.dataset.model=model;return o;}));showSpeed();
  }
  $("speed-tool").ontoggle=async()=>{
    if(!$("speed-tool").open || speedData)return;
    try {const r=await fetch("./breakpoints.json");if(!r.ok)throw Error();speedData=await r.json();speedOptions();}
    catch{$("speed-result").textContent="Chưa tải được bảng tốc đánh. Đóng rồi mở lại để thử.";}
  };
  for(const id of ["speed-form","speed-now","speed-change"]) $(id).oninput=showSpeed;
  function referenceBuild(id, lane) {
    const support = "Trang bị trợ thủ → Giày Kiên Cường → Khiên Thất Truyền → Huân Chương Troy → Giáp Thống Khổ → Giáp Hộ Mệnh";
    const guides = {
      florentino: ["Tà Thần", "Giày Kiên Cường → Thương Longinus → Áo Choàng Băng Giá → Huân Chương Troy → Nanh Fenrir → Giáp Hộ Mệnh",
        "Gặp đội hình hồi phục mạnh, cân nhắc Đao Truy Hồn ở một ô sát thương. Bài viết không chỉ định ô cụ thể."],
      maloch: ["Trợ thủ", support, "Nếu pháp sư địch đang dẫn trước và xạ thủ chưa gây nhiều áp lực, mua Huân Chương Troy trước món giáp vật lý kế tiếp."],
      thane: ["Trợ thủ", support, "Khung đồ khi địch có cả sát thương vật lý và phép. Ưu tiên phòng thủ theo nguồn sát thương đang đe dọa chủ lực."]
    };
    const guide = guides[id];
    if (!guide || lane !== guide[0]) return "";
    return '<details><summary>Lộ trình tham khảo · ' + escapeHtml(nameFor(id)) + '</summary><p>' +
      guide[1] + '</p><p>' + guide[2] + '</p><a target="_blank" rel="noopener" href="https://vnesports.net/' +
      id + '">Nguồn bộ đồ · VnEsports</a></details>';
  }
  function renderPickTools(boards,blind,game,teams) {
    const key=JSON.stringify([state.games.length,game.blue,boards,teams,blind,opponentOnly]);
    if(key===toolKey)return;toolKey=key;
    pieces=teams.flatMap((ids,team)=>ids.map(id=>({id,team})));
    $("after-pick").hidden=blind || !pieces.length;
    if($("after-pick").hidden)return;
    const profiles=boards.map(b=>Object.entries(b).flatMap(([lane,id])=>vietnamProfiles[lane]?.[id]??[]));
    const labels=["Bên xanh","Bên đỏ"];
    if(opponentOnly)labels[1]="Đối thủ";
    $("pick-gear").innerHTML=teams.map((ids,i)=>ids.map(id=>{
      const lane=Object.keys(boards[i]).find(l=>boards[i][l]===id);
      const items=vietnamEquipment[lane]?.[id]??[];
      const healers=Object.entries(boards[1-i]).filter(([l,h])=>vietnamProfiles[l]?.[h]?.includes("Hồi máu")).map(([,h])=>nameFor(h));
      const anti=items.find(x=>/truy hồn/i.test(x));
      const tip=anti && healers.length ? "Ưu tiên "+anti+" khi cần giảm hồi máu của "+healers.join(", ")+". " : "";
      return "<p><b>"+escapeHtml(nameFor(id))+"</b> · "+labels[i]+" · "+escapeHtml(lane??"Chưa xác định đường")+"<br>"+escapeHtml(tip+(items.length?items.join(" / ")+" · AOV Update VN":"Chưa có món được ghi nhận cho vị trí này."))+"</p>" + referenceBuild(id, lane);
    }).join("")).join("");
    const styles=["Khống chế","Sốc sát thương","Cấu rỉa","DPS / tích cộng dồn","Hỗ trợ / chống chịu"];
    $("team-styles").innerHTML=profiles.map((tags,i)=>teams[i].length?"<p><b>"+labels[i]+"</b><br>Có trong dữ liệu: "+(styles.filter(t=>tags.includes(t)).join(", ")||"chưa ghi nhận")+"<br>Chưa thấy trong các tướng đã chốt: "+(styles.filter(t=>!tags.includes(t)).join(", ")||"đã đủ nhóm")+"</p>":"").join("");
    $("tactic-tool").hidden=isRank || opponentOnly;
    $("map-piece").replaceChildren(...pieces.map((p,i)=>new Option(labels[p.team]+" · "+nameFor(p.id),i)));resetMap();speedOptions();
  }
  function renderCounters(game, turn, hidden) {
    const expanded = $("counter-results").querySelector("details")?.open;
    const selectedTarget = opponentOnly ? "" : $("counter-target").value;
    const scanned = !opponentOnly && scannedDraft !== null;
    const observed = (scannedDraft ?? []).filter(row => row.confirmed);
    const observedPicks = side => [...new Set(observed.filter(row => row.kind === "pick" && row.side === side).map(row => row.id))];
    const active = opponentOnly || (scanned ? observed.some(row => row.kind === "pick") : turn?.kind === "pick");
    const opponents = new Set(opponentOnly ? opponentSelection : scanned ? observedPicks("red") : !turn || hidden ? [] : game.turns
      .filter(entry => entry.kind === "pick" && entry.side !== turn.side).flatMap(entry => entry.ids));
    const rows = counterRows.filter(row => selectedTarget ? row.key === selectedTarget : opponents.has(row.target));
    const unavailableIds = new Set(observed.map(row => rules.heroKey(state.settings, row.id)));
    const reason = opponentOnly ? opponentHas : scanned ? id => unavailableIds.has(rules.heroKey(state.settings, id)) : rules.eligibility(state, turn, true);
    const candidates = new Map();
    for (const row of rows) {
      for (const [index, ids] of row.pairs.entries()) {
        for (const id of ids) {
          if (row.tactical && !selectedTarget && rows.some(other =>
            !other.tactical && other.target === row.target && other.pairs.some(picks => picks.includes(id)))) continue;
          if (!candidates.has(id)) candidates.set(id, { id, good: new Map(), bad: new Map(), verified: new Set(), mixed: new Map() });
          if (!row.tactical && index === 0) candidates.get(id).verified.add(row.target);
          const matchups = index === 0 ? candidates.get(id).good : candidates.get(id).bad;
          const lanes = matchups.get(row.target) ?? [];
          const fromUser = index === 0 ? row.contributed?.[row.target]?.includes(id) :
            row.contributed?.[id]?.includes(row.target);
          const source = row.source ?? (fromUser ? "người dùng bổ sung" : row.direct[index].includes(id) ? "Qzadd" :
            row.tips[id] && index === 0 ? "theo cơ chế" : "Qzadd (tra chéo)");
          lanes.push(row.lane + " · " + source);
          matchups.set(row.target, lanes);
        }
      }
    }
    for (const entry of candidates.values()) {
      for (const [target, lanes] of entry.good) {
        if (!entry.bad.has(target)) continue;
        entry.mixed.set(target, [...new Set([...lanes, ...entry.bad.get(target)])]);
        entry.good.delete(target);
        entry.bad.delete(target);
        entry.verified.delete(target);
      }
    }
    const side = scanned ? $("draft-perspective").value : turn?.side ?? $("draft-perspective").value;
    const picks = opponentOnly ? [] : scanned ? observedPicks("blue") : game.turns
      .filter(row => row.kind === "pick" && row.side === side).flatMap(row => row.ids);
    const picksFor = color => opponentOnly ? (color === "red" ? opponentSelection : []) : scanned ? observedPicks(color) :
      game.turns.filter(row => row.kind === "pick" && row.side === color).flatMap(row => row.ids);
    const boards = ["blue", "red"].map(color => assignLineup(picksFor(color), game.lanePins?.[color]));
    renderPickTools(boards, hidden && !!turn, game, ["blue", "red"].map(picksFor));
    const pins = game.lanePins?.[side];
    const assigned = assignLineup(picks, pins);
    const missing = positions.filter(position => !assigned[position]);
    if (opponentOnly) suggestedLane ||= positions[0];
    else if (lineupSide !== side || !missing.includes(suggestedLane)) suggestedLane = "";
    renderLineup(picks, assigned, side, nameOf(rules.onSide(game, side)), active && picks.length < 5, pins);
    $("draft-favorites").hidden = !active;
    evidenceByHero = new Map();
    renderedPairs = [];
    const showPlan = turn?.kind === "ban" && !hidden && !opponentOnly && !scanned;
    $("plan-controls").hidden = !showPlan;
    const planOptions = showPlan ? roster.filter(({ id }) => !rules.eligibility(state, { ...turn, kind: "pick" })(id)) : [];
    const intended = game.planned?.[turn?.team];
    const planned = planOptions.some(({ id }) => id === intended) ? intended : "";
    if (showPlan) {
      $("planned-hero").innerHTML = '<option value="">Chưa chọn</option>' + planOptions.map(({ id }) =>
        '<option value="' + escapeHtml(id) + '">' + escapeHtml(nameFor(id)) + '</option>').join("");
      $("planned-hero").value = planned;
    }
    if (turn?.kind === "ban" && !hidden && !selectedTarget) {
      $("counter-results").innerHTML = renderBanSuggestions(turn, picks, planned);
      featuredHeroes = new Map();
      return;
    }
    const focus = suggestedLane || lane;
    const pairTurn = !opponentOnly && !hidden && !scanned && turn?.kind === "pick" && turn.count === 2;
    const needed = active && picks.length < 5 ? (focus && !pairTurn ? [focus] : missing) : [];
    const allies = new Set(picks);
    const teamStyles = new Set(Object.entries(assigned).map(([position, id]) => vietnamProfiles[position]?.[id]?.[0]).filter(Boolean));
    const combosByHero = new Map();
    const completeCombos = [];
    const partnerMatches = new Map();
    for (const { hero, lane: position, ally } of vietnamPartners) {
      const candidate = assigned[position] === hero ? ally : allies.has(ally) &&
        (!needed.length || needed.includes(position)) ? hero : null;
      if (!candidate || allies.has(candidate) || reason(candidate)) continue;
      const names = partnerMatches.get(candidate) ?? new Set();
      names.add(candidate === hero ? ally : hero);
      partnerMatches.set(candidate, names);
      if (!candidates.has(candidate)) {
        candidates.set(candidate, { id: candidate, good: new Map(), bad: new Map(), mixed: new Map(), verified: new Set() });
      }
    }
    for (const combo of window.DRAFT_TEAM_COMBOS) {
      const ids = Object.keys(combo.heroes);
      const missing = ids.filter(id => !allies.has(id));
      const joined = ids.length - missing.length;
      if (!joined || missing.some(id => reason(id)) || missing.length > 5 - picks.length) continue;
      const threats = (combo.threats ?? []).filter(id => opponents.has(id));
      if (!missing.length) completeCombos.push(combo);
      for (const id of missing) {
        if (needed.length && !needed.includes(combo.heroes[id])) continue;
        const complete = missing.length === 1;
        const points = (complete ? 2 : 1) - (threats.length ? 1 : 0);
        const current = combosByHero.get(id);
        if (!current || current.points < points || current.points === points && complete && !current.complete) {
          combosByHero.set(id, { combo, points, complete });
        }
        if (!candidates.has(id)) candidates.set(id, { id, good: new Map(), bad: new Map(), mixed: new Map(), verified: new Set() });
      }
    }
    let recommendations = picks.length >= 5 && !selectedTarget ? [] : needed.length ? roster.filter(({ id }) =>
      !reason(id) && needed.some(position => fitsLane(id, position))).map(({ id }) =>
      candidates.get(id) ?? { id, good: new Map(), bad: new Map(), mixed: new Map(), verified: new Set() }) :
      [...candidates.values()].filter(entry => (entry.good.size || entry.mixed.size || combosByHero.has(entry.id) || partnerMatches.has(entry.id)) &&
        (!turn || !reason(entry.id)));
    const subset = (left, right) => [...left.keys()].every(id => right.has(id));
    const dominates = (a, b) => subset(b.good, a.good) && subset(a.bad, b.bad) &&
      subset(a.mixed, b.mixed) && (a.good.size > b.good.size || a.bad.size < b.bad.size || a.mixed.size < b.mixed.size);
    const dominated = new Set(recommendations.filter(entry =>
      recommendations.some(other => dominates(other, entry))));
    const { board } = window.QZADD_TIERS;
    const evidenceLanes = labels => [...new Set(labels.map(label => label.split(" · ")[0]))]
      .filter(lane => Object.hasOwn(board, lane));
    const matchupTargets = [...new Set([...opponents, ...rows.filter(() => selectedTarget).map(row => row.target)])];
    for (const entry of recommendations) {
      const fitLanes = needed.filter(position => fitsLane(entry.id, position)).sort((a, b) =>
        (favoriteMode === "all" ? 0 : Number(Boolean(favorites[b]?.includes(entry.id))) -
          Number(Boolean(favorites[a]?.includes(entry.id)))) ||
        Number(lanePools[b].main.has(entry.id)) - Number(lanePools[a].main.has(entry.id)) ||
        (tierFor(entry.id, [b])?.weight ?? 0) - (tierFor(entry.id, [a])?.weight ?? 0));
      entry.tier = tierFor(entry.id, fitLanes.length ? fitLanes :
        evidenceLanes([...entry.good.values(), ...entry.mixed.values()].flat()));
      entry.fitLanes = fitLanes;
      entry.favoriteLanes = fitLanes.filter(position => favorites[position]?.includes(entry.id));
      if (favoriteMode === "only" && entry.favoriteLanes.length) entry.fitLanes = entry.favoriteLanes;
      if (pro) {
        const relevant = [...matchupTargets.map(id => pro.record(entry.id, "against", id)),
          ...picks.map(id => pro.record(entry.id, "with", id))].filter(record => record.rows.length);
        const display = esportsView ?? pro;
        const visible = [...matchupTargets.map(id => display.record(entry.id, "against", id)),
          ...picks.map(id => display.record(entry.id, "with", id))].filter(record => record.rows.length)
          .sort((a, b) => b.rows.length - a.rows.length);
        const overall = display.record(entry.id);
        if (overall.rows.length) visible.push(overall);
        if (visible.length) evidenceByHero.set(entry.id, visible);
        entry.proScore = !isRank && !opponentOnly ? pro.adjustment(relevant) : 0;
      }
      const profileLanes = fitLanes.length ? fitLanes : entry.tier ? [entry.tier.lane] : [];
      entry.profiles = new Map(profileLanes
        .map(position => [position, vietnamProfiles[position]?.[entry.id]])
        .filter(([, profile]) => profile));
      // Reward a verified new playstyle for a lane the team is filling.
      const styleBonus = active && teamStyles.size &&
        [...entry.profiles].some(([position, [playstyle]]) =>
          fitLanes.includes(position) && !teamStyles.has(playstyle)) ? 0.5 : 0;
      entry.threats = new Map([...entry.bad].map(([target, labels]) =>
        [target, tierFor(target, evidenceLanes(labels))]));
      const risk = [...entry.threats.values()].reduce((total, tier) => total + 3 + (tier?.weight ?? 0), 0);
      const riskLanes = fitLanes.length ? fitLanes : entry.tier ? [entry.tier.lane] : positions;
      entry.softRisks = [...new Set(riskLanes.flatMap(position => vietnamRisks[position]?.[entry.id] ?? []))]
        .filter(id => opponents.has(id));
      const softRisk = entry.softRisks.filter(id => !entry.bad.has(id) && !entry.mixed.has(id))
        .reduce((total, id) => total + 1 + (tierFor(id)?.weight ?? 0) / 4, 0);
      const partnerBonus = Math.min(partnerMatches.get(entry.id)?.size ?? 0, 2) * 0.75;
      entry.score = 2 * entry.good.size - risk - softRisk + (entry.tier?.weight ?? 0) +
        (combosByHero.get(entry.id)?.points ?? 0) + partnerBonus + styleBonus + (entry.proScore ?? 0);
      entry.laneScores = Object.fromEntries(entry.fitLanes.map(position => [position,
        entry.score - (entry.tier?.weight ?? 0) + (tierFor(entry.id, [position])?.weight ?? 0) +
        (favoriteMode === "prefer" && entry.favoriteLanes.includes(position) ? 1 : 0)]));
    }
    if (active && favoriteMode === "only") recommendations = recommendations.filter(entry => entry.favoriteLanes.length);
    recommendations.sort((a, b) =>
      (active && favoriteMode === "prefer" ? Number(Boolean(b.favoriteLanes.length)) - Number(Boolean(a.favoriteLanes.length)) : 0) ||
      b.score - a.score ||
      Number(dominated.has(a)) - Number(dominated.has(b)) ||
      a.bad.size - b.bad.size || a.mixed.size - b.mixed.size ||
      b.verified.size - a.verified.size || b.good.size - a.good.size || nameFor(a.id).localeCompare(nameFor(b.id), "vi"));
    if (pairTurn) {
      renderedPairs = window.DRAFT_PICK_PAIRS(recommendations, missing.includes(focus) ? focus : "",
        id => rules.heroKey(state.settings, id), (a, aLane, b, bLane) => pairSynergy(a, aLane, b, bLane, assigned, opponents));
      if (focus && missing.includes(focus)) recommendations = recommendations.filter(entry => entry.fitLanes.includes(focus));
    }
    const featuredLanes = needed.length > 1 ? featuredByLane(recommendations) : new Map();
    if (featuredLanes.size) recommendations.sort((a, b) =>
      (active && favoriteMode === "prefer" ? Number(Boolean(b.favoriteLanes.length)) - Number(Boolean(a.favoriteLanes.length)) : 0) ||
      Number(featuredLanes.has(b.id)) - Number(featuredLanes.has(a.id)));
    const evidenceByLane = labels => {
      const sourcesByLane = new Map();
      for (const label of labels) {
        const [position, source] = label.split(" · ");
        if (!sourcesByLane.has(position)) sourcesByLane.set(position, new Set());
        sourcesByLane.get(position).add(source);
      }
      return [...sourcesByLane].map(([position, sources]) =>
        (lanePools[position]?.label ?? position) + " · " + [...sources].join(" + ")).join("; ");
    };
    const evidence = map => [...map].map(([target, labels]) =>
      nameFor(target) + " (" + evidenceByLane(labels) + ")").join(", ");
    const comboName = combo => Object.keys(combo.heroes).map(nameFor).join(" + ");
    const comboWarning = combo => {
      const threats = (combo.threats ?? []).filter(id => opponents.has(id)).map(nameFor);
      return threats.length ? '<br><span class="counter-risk">Đối thủ có ' +
        escapeHtml(threats.join(", ")) + ' · Giảm ưu tiên bài này.</span>' : "";
    };
    const tierLabel = ({ tier }) => tier === "Draft" ? "Theo đội hình" : tier;
    const riskDetails = ({ bad, threats }) => [...bad].map(([target, labels]) => {
      const threat = threats.get(target);
      const level = threat?.weight > 0 ? "counter-threat-high" : threat?.weight < 0 ? "counter-threat-low" : "";
      return '<span class="' + level + '" title="' + escapeHtml(evidenceByLane(labels)) + '">' +
        escapeHtml(nameFor(target)) + (threat ? ' · ' + tierLabel(threat) + ' ' + threat.lane : "") + '</span>';
    }).join(", ");
    const canPick = active && !scanned && !opponentOnly;
    featuredHeroes = new Map(canPick ? recommendations.slice(0, 3).map(({ id }, index) => [id, index + 1]) : []);
    const cards = recommendations.map((entry, index) => {
      const { id, good, bad, mixed, tier, fitLanes } = entry;
      const records = evidenceByHero.get(id);
      const featuredLane = featuredLanes.get(id);
      const displayTier = featuredLane ? tierFor(id, [featuredLane]) : tier;
      const profileLane = featuredLane ?? (entry.profiles.has(displayTier?.lane) ?
        displayTier.lane : entry.profiles.keys().next().value);
      const [playstyle, ...traits] = entry.profiles.get(profileLane) ?? [];
      const addsStyle = active && fitLanes.includes(profileLane) && teamStyles.size && !teamStyles.has(playstyle);
      const chartEnchantments = vietnamEnchantments[profileLane]?.[id] ?? [];
      const chartEquipment = vietnamEquipment[profileLane]?.[id] ?? [];
      const equipmentHint = profileLane === "Trợ thủ" && playstyle === "Hỗ trợ / chống chịu" ?
        "Khiên Thánh Quang khi cần che chắn đồng minh" :
        profileLane === "Xạ thủ" && traits.includes("Lối tốc đánh") ?
          "Vô ảnh tiễn khi cần đổi vị trí hoặc thoát giao tranh" : "";
      const synergy = combosByHero.get(id);
      const partners = partnerMatches.get(id);
      const name = escapeHtml(nameFor(id));
      const featured = index < 3;
      const cardClass = "counter-card" + (featured ? " counter-featured" : "");
      const body = '<span class="counter-avatar">' + portrait(heroesById.get(id)) +
        (featured ? '<span class="counter-rank" aria-hidden="true">' + (index + 1) + '</span>' : "") +
        '</span><span class="counter-copy"><strong>' + name +
        '</strong>' + (displayTier ? '<span class="counter-tier" data-tier="' + displayTier.tier + '">' +
          tierLabel(displayTier) + ' · ' + lanePools[displayTier.lane].label + '</span>' : '') +
        (entry.favoriteLanes.length ? '<span>Tướng tủ · ' + entry.favoriteLanes.map(position => lanePools[position].label).join(" / ") + '</span>' : '') +
        (fitLanes.length && (fitLanes.length > 1 && !featuredLane || displayTier?.lane !== (featuredLane ?? fitLanes[0])) ? '<span class="counter-balance" data-fit-lane="' + escapeHtml(featuredLane ?? fitLanes[0]) + '">' +
          (featuredLane ? lanePools[featuredLane].label : fitLanes.map(position => lanePools[position].label).join(" / ")) + '</span>' : '') +
        (playstyle ? '<span class="counter-playstyle" title="AOV Update VN · Beta 55.2">' +
          escapeHtml((addsStyle ? "Bổ sung " : "") + playstyle + " · " + lanePools[profileLane].label) + '</span>' : '') +
        (traits.length ? '<span>' + escapeHtml(traits.join(" · ")) + '</span>' : '') +
        (chartEquipment.length ? '<span><b>Nên có theo AOV Update VN</b> · ' +
          escapeHtml(chartEquipment.join(", ")) + '</span>' : '') +
        (chartEnchantments.length ? '<span><b>Phù hiệu theo AOV Update VN</b> · ' +
          escapeHtml(chartEnchantments.join(", ")) + '</span>' : '') +
        (equipmentHint ? '<span><b>Trang bị tình huống</b> · ' + escapeHtml(equipmentHint) + '</span>' : '') +
        (synergy ? '<span class="counter-synergy"><b>' + (synergy.complete ? "Hoàn thiện bài " : "Ghép bài ") +
          escapeHtml(comboName(synergy.combo)) + '</b><br>' + escapeHtml(synergy.combo.plan) + comboWarning(synergy.combo) + '</span>' : '') +
        (partners?.size ? '<span class="counter-synergy">Phối hợp với ' +
          escapeHtml([...partners].map(nameFor).join(", ")) + ' (Partner · AOV Update VN)</span>' : '') +
        (entry.softRisks.length ? '<span class="counter-risk">Cần dè chừng ' +
          escapeHtml(entry.softRisks.map(nameFor).join(", ")) + ' (Risk · AOV Update VN)</span>' : '') +
        '<span class="counter-balance">' + (good.size || bad.size || mixed.size ? good.size + ' thuận · ' + bad.size + ' bất lợi' : 'Chưa có dữ liệu kèo với đối thủ') +
        (mixed.size ? ' · ' + mixed.size + ' trái chiều' : '') + '</span>' +
        (good.size ? '<span>Khắc chế ' + escapeHtml(evidence(good)) + '</span>' : '') +
        rows.filter(row => good.has(row.target) && row.tips[id]).map(row =>
          '<span>' + escapeHtml(row.tips[id]) + '</span>').join("") +
        (bad.size ? '<span class="counter-risk">Bất lợi trước ' + riskDetails(entry) + '</span>' : "") +
        (mixed.size ? '<span class="counter-risk">Kèo trái chiều với ' + escapeHtml(evidence(mixed)) + '</span>' : "") +
        (records ? '<span class="counter-evidence">' + escapeHtml(gamesSummary(records[0])) + '</span>' : '') + '</span>';
      if (canPick && !records) return '<button type="button" class="' + cardClass + '" data-counter-pick="' + id +
        '" aria-pressed="' + selection.includes(id) + '">' + body +
        '<span class="counter-action">' + (selection.includes(id) ? "Đã chọn" : "Chọn") + '</span></button>';
      return '<div class="' + cardClass + '">' + body + (records ? '<div class="counter-actions">' +
        (canPick ? '<button type="button" class="counter-action" data-counter-pick="' + id +
          '" aria-pressed="' + selection.includes(id) + '">' + (selection.includes(id) ? "Đã chọn" : "Chọn") + '</button>' : '') +
        '<button type="button" class="counter-action" data-esports-hero="' + id + '" aria-label="Xem ván của ' + name +
        '">Xem ván</button></div>' : '') + '</div>';
    });
    const status = picks.length >= 5 && !selectedTarget ? (missing.length ? "Đã chốt đủ 5 tướng, còn vị trí chưa xếp được." :
      "Đội hình đã đủ 5 vị trí.") : needed.length ? (focus ? "Đang gợi ý cho " : "Vị trí đội hình còn thiếu: ") +
      needed.map(position => lanePools[position].label).join(", ") : scanned ? "Nhận diện từ màn hình · bên trái là đội bạn" : selectedTarget ? "Tra cứu kèo đã chọn" :
      combosByHero.size && !opponents.size ? "Gợi ý phối hợp với tướng đồng đội đã chốt" : turn && opponents.size ?
      "Gợi ý cho bên " + sideLabel[turn.side].toLowerCase() + " đang thao tác" : "Chờ đối thủ chốt tướng để gợi ý tự động";
    const unavailable = active && favoriteMode === "only" ? "Chưa có tướng tủ phù hợp đang khả dụng." :
      needed.length ? "Hiện không có tướng khả dụng cho vị trí này." : rows.length ? "Hiện không có tướng khắc chế khả dụng." : opponents.size ?
      "Chưa có dữ liệu cho các tướng đối thủ đã chốt." : "Bạn cũng có thể tra kèo thủ công bên dưới.";
    $("counter-results").innerHTML = '<p class="counter-status">' + escapeHtml(status) + '</p>' +
      (renderedPairs.length ? '<h4>Gợi ý chọn hai tướng</h4><div class="counter-cards pick-pairs">' +
        renderedPairs.map(({ ids, lanes, note }, index) => '<button type="button" class="counter-card" data-pick-pair="' +
          index + '" aria-pressed="' + ids.every(id => selection.includes(id)) + '"><span class="counter-copy"><strong>' +
          escapeHtml(ids.map((id, slot) => nameFor(id) + " · " + lanePools[lanes[slot]].label).join(" + ")) + '</strong><span>' +
          escapeHtml(note) + '</span></span><span class="counter-action">Chọn cặp</span></button>').join("") + '</div>' : '') +
      completeCombos.map(combo => '<p class="counter-note counter-synergy"><strong>Đã ghép ' +
        escapeHtml(comboName(combo)) + '</strong>. ' + escapeHtml(combo.plan) + comboWarning(combo) + '</p>').join("") +
      (cards.length ? '<div class="counter-cards">' + cards.slice(0, 3).join("") + '</div>' :
        (picks.length >= 5 && !selectedTarget ? "" : '<p class="counter-note">' + unavailable + '</p>')) +
      (cards.length > 3 ? '<details class="counter-more"' + (expanded ? ' open' : '') + '><summary>Xem thêm ' + (cards.length - 3) +
        ' gợi ý</summary><div class="counter-cards">' + cards.slice(3).join("") + '</div></details>' : "") +
      (selectedTarget && rows.length ? '<p class="counter-note">Bất lợi khi gặp tướng này: ' +
        escapeHtml(rows[0].pairs[1].map(nameFor).join(", ") || "Chưa có dữ liệu") + '.</p>' : "");
  }

  function renderDraft() {
    const game = state.games.at(-1);
    if (opponentOnly) {
      $("opponent-count").textContent = opponentSelection.length + "/5";
      $("opponent-clear").disabled = !opponentSelection.length;
      $("opponent-list").innerHTML = opponentSelection.map(id => '<button type="button" class="quiet" data-opponent="' +
        escapeHtml(id) + '" aria-label="Bỏ ' + escapeHtml(nameFor(id)) + '"><span class="opponent-avatar">' +
        portrait(heroesById.get(id)) + '</span>' + escapeHtml(nameFor(id)) + '<span aria-hidden="true">×</span></button>').join("");
      $("pool-note").textContent = "";
      renderCounters(game, null, false);
      renderRoster(null);
      return;
    }
    const number = state.games.length;
    const settings = state.settings;
    const score = rules.score(state);
    const live = scannedDraft?.some(row => row.confirmed);
    const turn = live ? null : rules.activeTurn(state);
    const winner = rules.seriesWinner(state);
    const hidden = rules.isBlind(settings, number);
    const blue = game.blue;
    const red = rules.opposite(blue);
    $("format-label").textContent = "BO" + settings.format;
    $("mode-label").textContent = isRank ? "Rank thường" : hidden ? "Chọn Ẩn" : settings.mode === "global" ? "Global Ban/Pick" : "Theo từng ván";
    $("match-blue").textContent = nameOf(blue);
    $("match-red").textContent = nameOf(red);
    $("score-blue").textContent = score[blue];
    $("score-red").textContent = score[red];
    $("game-label").textContent = "Ván " + number;
    const turnAction = hidden ? "chọn ẩn" : turn && actionLabel[turn.kind] +
      (turn.kind === "pick" && turn.count > 1 ? " " + turn.count : "") + " tướng";
    $("turn-label").textContent = live ? "Tự điền từ ảnh hoặc màn hình" : winner ? nameOf(winner) + " thắng series" :
      turn ? sideLabel[turn.side] + " " + turnAction : "Draft đã hoàn tất";
    $("turn-label").dataset.side = turn?.side ?? "";
    $("games").innerHTML = Array.from({ length: settings.format }, (_, i) => {
      const row = state.games[i];
      const current = i === number - 1 && !row.winner;
      const finished = row?.winner;
      const text = "Ván " + (i + 1) + (finished ? ", " + nameOf(row.winner) + " thắng" : current ? ", đang mở" : ", chưa đấu");
      return '<span class="game-step' + (current ? " current" : "") + (finished ? " finished" : "") +
        '" aria-label="' + escapeHtml(text) + '" title="' + escapeHtml(text) + '">' + (i + 1) + '</span>';
    }).join("");
    renderTeam(game, "blue", turn, hidden);
    renderTeam(game, "red", turn, hidden);
    renderCounters(game, turn, hidden);
    renderRoster(turn);

    $("pool-note").textContent = live ? "Bàn đang hiển thị các ô đã xác nhận từ vùng game." : turn
      ? (hidden ? "Chọn đủ 5 tướng. Đội hình được mở khi hai bên đã chốt." :
        "Tướng đã cấm hoặc đã chọn trong ván được khóa trong kho.")
      : "Xem lại các lượt trong Lịch sử.";
    $("selection").textContent = live ? "Sang ván mới, bấm Làm mới từ đầu để xóa lượt đã ghi." : selection.length
      ? selection.map(nameFor).join(", ")
      : turn ? "Chọn " + turn.count + " tướng từ kho" : winner ? "Series đã kết thúc" : "Chờ ghi kết quả ván";
    $("commit").textContent = live ? "Đang tự điền" : turn ? (hidden ? "Chốt đội hình" :
      turn.kind === "pick" && turn.count > 1 ? "Chốt " + turn.count + " tướng" :
      isRank && turn.kind === "ban" && turn.count > 1 ? "Chốt " + turn.count + " tướng cấm" :
        "Xác nhận " + actionLabel[turn.kind]) : "Ghi kết quả";
    $("commit").disabled = Boolean(live) || winner !== null || Boolean(turn && selection.length !== turn.count);
    $("skip-draft").hidden = turn?.kind !== "ban";
    $("undo").disabled = Boolean(live) || !(selection.length || number > 1 || game.turns.length || game.winner || game.draftSkipped || game.skipBansFrom !== undefined);
    $("undo").textContent = selection.length ? "Bỏ chọn" : game.winner || !game.draftSkipped && game.skipBansFrom === undefined && !game.turns.length && number > 1 ? "Hoàn tác kết quả" : "Hoàn tác";
    $("timer-toggle").disabled = !turn;
    positionControl();
    if (live) $("swap").disabled = true;
    renderClock();
  }

  function renderHistory() {
    const score = rules.score(state);
    const winner = rules.seriesWinner(state);
    $("history-summary").textContent = nameOf("A") + " " + score.A + " – " + score.B + " " + nameOf("B") +
      (winner ? " · " + nameOf(winner) + " thắng series" : " · BO" + state.settings.format);
    $("history-games").innerHTML = state.games.map((game, i) => {
      const number = i + 1;
      const blind = rules.isBlind(state.settings, number);
      const concealed = blind && !game.draftSkipped && game.turns.length < 2;
      const sides = ["blue", "red"].map(side => {
        const team = rules.onSide(game, side);
        const format = kind => game.turns.filter(turn => turn.side === side && turn.kind === kind)
          .flatMap(turn => turn.ids).map(id => escapeHtml(nameFor(id))).join(", ") || "—";
        const list = concealed ? '<p>Đội hình đang ẩn</p>' : '<dl>' + (blind ? "" :
          '<div><dt>Cấm</dt><dd>' + format("ban") + '</dd></div>') +
          '<div><dt>Chọn</dt><dd>' + format("pick") + '</dd></div></dl>';
        return '<section class="history-team ' + side + '"><h3>' + escapeHtml(nameOf(team)) + ' / ' +
          sideLabel[side] + '</h3>' + list + '</section>';
      });
      const status = game.winner ? nameOf(game.winner) + " thắng" : game.draftSkipped ? "Đã bỏ qua cấm/chọn" : game.turns.length ? "Chưa ghi kết quả" : "Chưa cấm chọn";
      return '<article class="history-game"><div class="history-head"><h2>Ván ' + number + '</h2><span>' +
        escapeHtml(status) + '</span></div><div class="history-sides">' + sides.join("") + '</div></article>';
    }).join("");
  }

  function render() {
    if (route().view === "history") renderHistory();
    if (route().view === "draft") renderDraft();
  }

  function chooseHero(id) {
    if (opponentOnly) {
      const existing = opponentSelection.find(other => rules.heroKey(state.settings, other) === rules.heroKey(state.settings, id));
      if (existing === id) opponentSelection = opponentSelection.filter(other => other !== id);
      else if (existing) opponentSelection = opponentSelection.map(other => other === existing ? id : other);
      else if (opponentSelection.length < 5) opponentSelection.push(id);
      else {
        $("opponent-limit").textContent = "Đã đủ 5 tướng. Bỏ một tướng để thay thế.";
        return;
      }
      $("opponent-limit").textContent = "";
      renderDraft();
      return;
    }
    if (scannedDraft?.some(row => row.confirmed)) return;
    const turn = rules.activeTurn(state);
    if (!turn || !heroesById.has(id)) return;
    const reason = rules.eligibility(state, turn, true)(id);
    if (reason) {
      tell(nameFor(id) + ". " + reason);
      return;
    }
    pendingPair = undefined;
    if (selection.includes(id)) {
      selection = selection.filter(value => value !== id);
    } else {
      if (selection.length === turn.count) {
        tell("Đã đủ tướng cho lượt này. Bỏ một tướng trong lựa chọn để thay thế.");
        return;
      }
      const match = selection.find(value => rules.heroKey(state.settings, value) === rules.heroKey(state.settings, id));
      if (match) selection = selection.filter(value => value !== match);
      selection.push(id);
    }
    tell("");
    renderDraft();
  }

  function remaining() {
    return clock.deadline === null ? clock.remaining : Math.max(0, clock.deadline - Date.now());
  }

  function renderClock() {
    const value = Math.ceil(remaining() / 1000);
    const minutes = String(Math.floor(value / 60)).padStart(2, "0");
    const seconds = String(value % 60).padStart(2, "0");
    $("timer-display").textContent = minutes + ":" + seconds;
    $("timer-display").classList.toggle("urgent", value <= 5 && Boolean(rules.activeTurn(state)));
    $("timer-toggle").textContent = clock.deadline !== null ? "Tạm dừng" : value === 0 ? "Đặt lại" :
      value < state.settings.seconds ? "Tiếp tục" : "Bắt đầu";
  }

  function toggleClock() {
    if (!rules.activeTurn(state)) return;
    const value = remaining();
    if (clock.deadline !== null) clock = { remaining: value, deadline: null };
    else if (value === 0) clock = initialClock();
    else clock.deadline = Date.now() + value;
    save();
    renderClock();
  }

  function tick() {
    if (clock.deadline !== null && remaining() === 0) {
      clock = { remaining: 0, deadline: null };
      save();
      tell("Hết giờ lượt. Trọng tài có thể xác nhận hoặc đặt lại đồng hồ.");
    }
    if (clock.deadline !== null || clock.remaining === 0) renderClock();
  }

  function commit() {
    const turn = rules.activeTurn(state);
    if (!turn) {
      if (!rules.seriesWinner(state)) openResult();
      return;
    }
    if (!rules.recordTurn(state, selection)) {
      tell("Đội hình chưa hợp lệ. Hãy kiểm tra lựa chọn và quy định trùng tướng.");
      return;
    }
    if (pendingPair?.ids.every(id => selection.includes(id))) {
      const game = state.games.at(-1);
      game.lanePins ??= {};
      game.lanePins[turn.side] ??= {};
      pendingPair.lanes.forEach((position, index) => { game.lanePins[turn.side][position] = pendingPair.ids[index]; });
    }
    pendingPair = undefined;
    selection = [];
    clock = initialClock();
    save();
    tell("");
    renderDraft();
  }

  function skipDraft() {
    if (rules.activeTurn(state)?.kind !== "ban") return;
    const game = state.games.at(-1);
    game.skipBansFrom = game.turns.length;
    selection = [];
    clock = initialClock();
    save();
    tell("Đã bỏ qua các lượt cấm còn lại. Tiếp tục chọn tướng.");
    renderDraft();
    $("search").focus({ preventScroll: true });
  }

  function undo() {
    pendingPair = undefined;
    if (selection.length) {
      selection = [];
      tell("");
    } else {
      const action = rules.undo(state);
      if (!action) return;
      const game = state.games.at(-1);
      for (const [side, pins] of Object.entries(game.lanePins ?? {})) {
        const picks = game.turns.filter(row => row.kind === "pick" && row.side === side).flatMap(row => row.ids);
        for (const position of positions) if (!picks.includes(pins[position])) delete pins[position];
      }
      clock = initialClock();
      save();
      tell(action === "result" ? "Đã mở lại kết quả của ván trước." : action === "skip" ? "Đã mở lại các lượt cấm." : "Đã hoàn tác lượt vừa chốt.");
    }
    renderDraft();
  }

  function positionControl() {
    const game = state.games.at(-1);
    const enabled = !game.winner && !game.draftSkipped && game.skipBansFrom === undefined && !game.turns.length && !selection.length;
    $("swap").disabled = !enabled;
  }

  function swap() {
    const game = state.games.at(-1);
    if (game.winner || game.draftSkipped || game.skipBansFrom !== undefined || game.turns.length || selection.length) return;
    game.blue = rules.opposite(game.blue);
    if (state.games.length === 1) state.settings.firstBlue = game.blue;
    save();
    tell("Đã đổi bên cho ván " + state.games.length + ".");
    renderDraft();
  }

  function openResult() {
    const dialog = $("result-dialog");
    if (dialog.open) return;
    const game = state.games.at(-1);
    $("result-title").textContent = "Đội thắng ván " + state.games.length;
    $("result-blue").textContent = nameOf(game.blue);
    $("result-red").textContent = nameOf(rules.opposite(game.blue));
    dialog.showModal();
  }

  function result(side) {
    const game = state.games.at(-1);
    if (!rules.recordWinner(state, rules.onSide(game, side))) return;
    $("result-dialog").close();
    clock = initialClock();
    save();
    tell("Đã ghi kết quả ván.");
    renderDraft();
  }

  function renderRestrictions() {
    const q = norm($("restrictions-search").value.trim());
    const candidates = q ? roster.filter(hero => norm(heroLabel(hero)).includes(q)) : roster.filter(hero => restrictions.has(hero.id));
    const canEdit = !state.games.at(-1).turns.length && !state.games.at(-1).winner;
    $("restrictions-list").innerHTML = candidates.length ? candidates.map(hero =>
      '<label><input type="checkbox" data-restrict="' + escapeHtml(hero.id) + '"' +
      (restrictions.has(hero.id) ? " checked" : "") + (canEdit ? "" : " disabled") + '> ' +
      escapeHtml(heroLabel(hero)) + '</label>').join("") :
      '<p>' + (q ? "Không tìm thấy tướng." : "Chưa có tướng bị cấm bởi BTC.") + '</p>';
  }

  function syncSettingsFields() {
    $("final-settings").hidden = Number(input("format").value) !== 7;
    $("mirror-setting").hidden = input("final").value !== "blind";
  }

  function openSettings() {
    const { settings, games } = state;
    const locked = games.length > 1 || games[0].turns.length > 0;
    for (const key of ["teamA", "teamB", "format", "mode", "firstBlue", "alternate", "seconds", "final", "groupFlowborn"]) {
      const value = settings[key];
      input(key).value = typeof value === "boolean" ? (value ? "yes" : "no") : value;
      input(key).disabled = (isRank && ["format", "mode", "alternate"].includes(key)) ||
        (locked && !["teamA", "teamB", "seconds"].includes(key));
    }
    input("mirrors").checked = settings.mirrors;
    input("mirrors").disabled = locked;
    restrictions = new Set(settings.restricted);
    $("restrictions-search").value = "";
    $("settings-note").textContent = locked
      ? "Có thể đổi tên đội và đồng hồ. Tướng cấm của BTC được chỉnh trước lượt đầu của mỗi ván."
      : "Thiết lập luật series trước lượt đầu tiên.";
    syncSettingsFields();
    renderRestrictions();
    $("settings-dialog").showModal();
  }

  function saveSettings(event) {
    event.preventDefault();
    const teamA = input("teamA").value.trim();
    const teamB = input("teamB").value.trim();
    if (!teamA || !teamB || norm(teamA) === norm(teamB)) {
      $("settings-note").textContent = "Nhập hai tên đội khác nhau.";
      input(!teamA ? "teamA" : "teamB").focus();
      return;
    }
    const settings = state.settings;
    const firstGameOpen = state.games.length === 1 && !state.games[0].turns.length;
    const current = state.games.at(-1);
    const seconds = Number(input("seconds").value);
    const updateClock = seconds !== settings.seconds;
    const canEditRestrictions = !current.turns.length && !current.winner;
    Object.assign(settings, {
      teamA, teamB, seconds,
      format: Number(input("format").value), mode: input("mode").value, firstBlue: input("firstBlue").value,
      alternate: input("alternate").value === "yes", final: input("final").value, mirrors: input("mirrors").checked,
      groupFlowborn: input("groupFlowborn").value === "yes",
      restricted: canEditRestrictions ? [...restrictions] : settings.restricted,
    });
    if (firstGameOpen) state.games[0].blue = settings.firstBlue;
    if (updateClock) clock = initialClock();
    selection = [];
    save();
    $("settings-dialog").close();
    tell("Đã lưu thiết lập.");
    render();
  }

  function openRestart() {
    dialogReturn = document.activeElement;
    $("confirm-dialog").returnValue = "";
    $("confirm-dialog").showModal();
  }

  function restart() {
    if ($("confirm-dialog").returnValue !== "confirm") {
      dialogReturn?.focus();
      return;
    }
    state = rules.start(structuredClone(state.settings));
    delete state.settings.legacyRankBans;
    selection = [];
    pendingPair = undefined;
    clock = initialClock();
    document.dispatchEvent(new Event("draft-reset"));
    save();
    $("settings-dialog").close();
    location.hash = "draft";
    tell("Đã làm mới bàn cấm chọn.");
    renderRoute();
  }

  function exportSeries() {
    const copy = structuredClone(state);
    const game = copy.games.at(-1);
    if (rules.isBlind(copy.settings, copy.games.length) && !game.draftSkipped && game.turns.length < 2) {
      game.turns = [];
      game.hiddenDraftInProgress = true;
    }
    const data = { version: 1, exportedAt: new Date().toISOString(), ...copy };
    const url = URL.createObjectURL(new Blob([JSON.stringify(data, null, 2)], { type: "application/json" }));
    const link = document.createElement("a");
    link.href = url;
    link.download = "draft-desk-series.json";
    document.body.append(link);
    link.click();
    link.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  }

  $("heroes").addEventListener("click", event => {
    const button = event.target.closest("[data-hero]");
    if (button) chooseHero(button.dataset.hero);
  });
  $("opponent-mode").addEventListener("click", () => {
    opponentOnly = !opponentOnly;
    suggestedLane = "";
    $("opponent-mode").setAttribute("aria-pressed", String(opponentOnly));
    $("view-draft").classList.toggle("opponent-mode", opponentOnly);
    $("opponent-picks").hidden = !opponentOnly;
    $("opponent-picker-actions").hidden = !opponentOnly;
    $("opponent-view-results").hidden = !opponentOnly;
    $("opponent-back").hidden = !opponentOnly;
    $("opponent-limit").textContent = "";
    $("pool-title").textContent = opponentOnly ? "Kho tướng đối thủ" : "Kho tướng";
    $("search").placeholder = opponentOnly ? "Tìm tướng đối thủ…" : "Tìm tướng…";
    const panel = $("counter-panel");
    if (opponentOnly) $("heroes").closest(".board").append(panel);
    else $("heroes").before(panel);
    tell("");
    renderDraft();
  });
  $("opponent-list").addEventListener("click", event => {
    const button = event.target.closest("[data-opponent]");
    if (!button) return;
    chooseHero(button.dataset.opponent);
    ($("opponent-list").querySelector("button") ?? $("search")).focus();
  });
  $("opponent-clear").addEventListener("click", () => {
    opponentSelection = [];
    $("opponent-limit").textContent = "";
    tell("");
    renderDraft();
    $("search").focus();
  });
  $("opponent-view-results").addEventListener("click", () => $("counter-title").focus());
  $("opponent-back").addEventListener("click", () => $("search").focus());
  document.addEventListener("keydown", event => {
    if (event.defaultPrevented || event.isComposing || opponentOnly || route().view !== "draft") return;
    const key = event.key.toLowerCase();
    const ctrl = event.ctrlKey && !event.metaKey && !event.altKey && !event.shiftKey;
    const dialogOpen = Boolean(document.querySelector("dialog[open]"));
    if (ctrl && key === "r") {
      event.preventDefault();
      if (!event.repeat && !dialogOpen) openRestart();
      return;
    }
    if (dialogOpen) return;
    const field = event.target.closest?.("input, textarea, select, [contenteditable]:not([contenteditable='false'])");
    if (ctrl && key === "z" && !field) {
      event.preventDefault();
      if (!event.repeat && !$("undo").disabled) undo();
      return;
    }
    if (key !== "enter" || event.ctrlKey || event.metaKey || event.altKey || event.shiftKey) return;
    const otherControl = event.target.closest?.("button, a, summary, video");
    if (field && field !== $("search")) return;
    if (otherControl && !otherControl.matches("#commit, #heroes [data-hero], [data-counter-pick]")) return;
    if (!rules.activeTurn(state) || $("commit").disabled) return;
    event.preventDefault();
    if (!event.repeat) commit();
  });
  document.addEventListener("error", event => {
    if (event.target instanceof HTMLImageElement) event.target.hidden = true;
  }, true);
  $("roles").addEventListener("click", event => {
    const button = event.target.closest("[data-role]");
    if (!button) return;
    role = button.dataset.role;
    saveFilters();
    $("heroes").scrollTop = 0;
    renderRoster();
    $("roles").querySelector('[data-role="' + role + '"]')?.focus({ preventScroll: true });
  });
  const laneFilter = $("lane-filter");
  const laneOptions = [["", "Mọi đường"], ...Object.entries(lanePools).map(([key, { label }]) => [key, label])];
  laneFilter.innerHTML = laneOptions.map(([key, label]) =>
    '<button type="button" data-lane="' + escapeHtml(key) + '" aria-pressed="false">' +
      filterIcon("lane-" + laneIcons[key]) + escapeHtml(label) + '</button>').join("");
  laneFilter.addEventListener("click", event => {
    const button = event.target.closest("[data-lane]");
    if (!button) return;
    lane = button.dataset.lane;
    saveFilters();
    $("heroes").scrollTop = 0;
    renderDraft();
  });
  for (const id of ["search", "available"]) {
    $(id).addEventListener("input", () => {
      saveFilters();
      $("heroes").scrollTop = 0;
      renderRoster();
    });
  }
  for (const [id, run] of Object.entries({
    "timer-toggle": toggleClock, commit, undo, swap, settings: openSettings,
    export: exportSeries, "skip-draft": skipDraft, restart: openRestart, "reset-draft": openRestart,
    "result-blue": () => result("blue"), "result-red": () => result("red"),
  })) {
    $(id).addEventListener("click", run);
  }
  window.addEventListener("hashchange", renderRoute);
  form.addEventListener("submit", saveSettings);
  form.addEventListener("change", event => {
    if (event.target === input("format") || event.target === input("final")) syncSettingsFields();
    if (event.target.dataset.restrict) {
      if (event.target.checked) restrictions.add(event.target.dataset.restrict);
      else restrictions.delete(event.target.dataset.restrict);
      if (!$("restrictions-search").value.trim()) renderRestrictions();
    }
  });
  $("restrictions-search").addEventListener("input", renderRestrictions);
  $("confirm-dialog").addEventListener("close", restart);
  for (const button of document.querySelectorAll("[data-close]")) {
    button.addEventListener("click", () => $(button.dataset.close).close());
  }

  $("counter-target").innerHTML = '<option value="">Tự động theo lượt chọn của đối thủ</option>' +
    [...positions, "Tham khảo chung"].map(lane => '<optgroup label="' + escapeHtml(lane) + '">' +
      counterRows.filter(row => row.lane === lane).map(row => '<option value="' + escapeHtml(row.key) + '">' +
        escapeHtml(nameFor(row.target) + (row.source ? " · " + row.source : "")) + '</option>').join("") + '</optgroup>').join("");
  $("counter-sources").innerHTML = Object.entries(window.DRAFT_COUNTERS.sources).map(([lane, post]) =>
    '<a href="https://www.facebook.com/Qzaddroaming/posts/' + post + '/">' + escapeHtml(lane) + '</a>').join("") +
    '<a href="../tier-list/?region=vn" target="_blank" rel="noopener">Bảng AOV Update VN</a>';
  $("counter-target").addEventListener("change", renderDraft);
  $("counter-lineup").addEventListener("click", event => {
    const button = event.target.closest("[data-suggest-lane]");
    if (!button) return;
    const position = button.dataset.suggestLane;
    suggestedLane = suggestedLane === position ? "" : position;
    renderDraft();
  });
  $("lineup-pins").addEventListener("change", event => {
    const id = event.target.dataset.pinHero;
    const position = event.target.value;
    if (!lineupPicks.includes(id)) return;
    const game = state.games.at(-1);
    game.lanePins ??= {};
    const pins = game.lanePins[lineupSide] ??= {};
    if (position && (!fitsLane(id, position) || (pins[position] !== id && lineupPicks.includes(pins[position])))) return;
    for (const lane of positions) if (pins[lane] === id) delete pins[lane];
    if (position) pins[position] = id;
    pendingPair = undefined;
    save();
    renderDraft();
    $("lineup-pins").querySelector('[data-pin-hero="' + CSS.escape(id) + '"]')?.focus({ preventScroll: true });
  });
  $("planned-hero").addEventListener("change", event => {
    const turn = rules.activeTurn(state);
    if (turn?.kind !== "ban") return;
    const game = state.games.at(-1);
    game.planned ??= {};
    game.planned[turn.team] = event.target.value;
    save();
    renderDraft();
  });
  $("counter-results").addEventListener("click", event => {
    const pairButton = event.target.closest("[data-pick-pair]");
    if (pairButton) {
      const pair = renderedPairs[Number(pairButton.dataset.pickPair)];
      const turn = rules.activeTurn(state);
      if (!pair || turn?.kind !== "pick" || turn.count !== 2 || !rules.validSelection(state, pair.ids)) return;
      pendingPair = pair;
      selection = [...pair.ids];
      tell("");
      renderDraft();
      $("commit").focus({ preventScroll: true });
      return;
    }
    const gameButton = event.target.closest("[data-esports-hero]");
    if (gameButton) {
      const id = gameButton.dataset.esportsHero;
      const records = evidenceByHero.get(id);
      if (!records?.length) return;
      $("esports-dialog-title").textContent = "Các ván của " + nameFor(id);
      const overall = records.at(-1);
      const teams = new Set(overall.rows.map(({ game, side }) => side === 0 ? game.blue : game.red));
      $("esports-profile").textContent = nameFor(id) + " · " + overall.wins + " thắng / " +
        overall.rows.length + " ván · " + teams.size + " đội đã chọn trong phạm vi đang xem.";
      $("esports-game-list").innerHTML = records.map((record, index) =>
        '<details class="counter-more"' + (index === 0 ? ' open' : '') + '><summary>' +
        escapeHtml(gamesSummary(record)) + '</summary><ol class="esports-games">' +
        record.rows.map(({ game, won }) => '<li>' + escapeHtml(game.league + " · " +
          game.date.split("-").reverse().join("/")) + ' · ' + [game.blue, game.red].map(team =>
            '<button type="button" class="quiet" data-esports-team="' + escapeHtml(team) + '">' + escapeHtml(team) + '</button>'
          ).join(" – ") + ' · Ván ' + game.game + ' · ' + (won ? "Thắng" : "Thua") + '</li>').join("") + '</ol></details>').join("");
      $("esports-dialog").showModal();
      return;
    }
    const choice = event.target.closest("[data-counter-pick]");
    if (choice && rules.activeTurn(state)) {
      const hero = choice.dataset.counterPick;
      chooseHero(hero);
      $("counter-results").querySelector('[data-counter-pick="' + hero + '"]')?.focus({ preventScroll: true });
    }
  });
  $("esports-game-list").addEventListener("click", event => {
    const team = event.target.closest("[data-esports-team]")?.dataset.esportsTeam;
    if (!team) return;
    const games = viewedGames.filter(game => game.blue === team || game.red === team);
    const wins = games.filter(game => game.blueWon === (game.blue === team)).length;
    const picks = new Map();
    for (const game of games) {
      for (const id of game.picks[game.blue === team ? 0 : 1]) picks.set(id, (picks.get(id) ?? 0) + 1);
    }
    const top = [...picks].sort((a, b) => b[1] - a[1]).slice(0, 3).map(([id, count]) => nameFor(id) + " (" + count + ")");
    $("esports-profile").textContent = team + " · " + wins + " thắng / " + games.length +
      " ván trong phạm vi đang xem. Chọn nhiều nhất: " + top.join(", ") + ".";
  });
  for (const id of ["esports-region", "esports-league", "esports-from", "esports-to"]) {
    $(id).addEventListener("change", updateEsportsView);
  }
  $("favorite-lane").innerHTML = positions.map(position => '<option value="' + escapeHtml(position) + '">' +
    escapeHtml(lanePools[position].label) + '</option>').join("");
  $("favorite-mode").value = favoriteMode;
  $("favorite-mode").addEventListener("change", event => {
    favoriteMode = event.target.value;
    saveFavorites();
    renderDraft();
  });
  $("favorite-lane").addEventListener("change", () => renderFavorites(true));
  $("favorite-hero").addEventListener("change", () => renderFavorites());
  $("favorite-toggle").addEventListener("click", () => {
    const position = $("favorite-lane").value;
    const id = $("favorite-hero").value;
    const list = favorites[position] ?? [];
    favorites[position] = list.includes(id) ? list.filter(other => other !== id) : [...list, id];
    saveFavorites();
    renderFavorites();
    renderDraft();
  });
  renderFavorites(true);
  const perspective = $("draft-perspective");
  try {
    applyPerspective(localStorage.getItem(perspectiveKey));
  } catch {
    applyPerspective("blue");
  }
  perspective.addEventListener("change", () => {
    applyPerspective(perspective.value);
    renderDraft();
    try { localStorage.setItem(perspectiveKey, perspective.value); } catch {}
  });
  restore();
  if (isRank) {
    document.title = "Ban Pick rank thường | Hỗ trợ Ban Pick";
    $("page-title").textContent = "Ban Pick rank thường";
    $("page-title").nextElementSibling.innerHTML = 'Mô phỏng rank từ Kim Cương. Chọn đủ 5 tướng rồi chốt cấm một lần cho mỗi bên. <a href="https://lienquan.garena.vn/chi-tiet-ban-cap-nhat-ngay-hoi-lien-quan-08-07-2026/">Nguồn Garena</a>';
    const rankOption = new Option("Rank thường", "rank");
    input("mode").add(rankOption);
  }
  $("settings").disabled = false;
  $("export").disabled = false;
  renderRoute();
  tell("");
  async function loadEsports(url) {
    const response = await fetch(url, { signal: AbortSignal.timeout(8000) });
    if (!response.ok) throw Error("Esports snapshot unavailable");
    const snapshot = await response.json();
    const { games, source, syncedAt } = snapshot;
    if (games?.length !== 200 ||
        source !== "https://atg-tools.vercel.app/data/esports.json" && !/^https:\/\/github\.com\/tienanhkz\/ATG-Repository\/blob\/[0-9a-f]{7,40}\/data\/esports\.json$/.test(source) ||
        !Number.isFinite(Date.parse(syncedAt))) throw Error("Invalid esports snapshot");
    if (esportsSnapshot && (Date.parse(esportsSnapshot.syncedAt) > Date.parse(syncedAt) ||
        Date.parse(esportsSnapshot.syncedAt) === Date.parse(syncedAt) &&
        (esportsSnapshot.archive?.length ?? 0) >= (snapshot.archive?.length ?? 0))) return;
    const history = snapshot.archive?.length >= games.length ? snapshot.archive : games;
    const index = window.DRAFT_ESPORTS.ranking(history);
    esportsSnapshot = snapshot;
    pro = index;
    const date = iso => iso.slice(0, 10).split("-").reverse().join("/");
    $("esports-source").innerHTML = pro.total + ' ván đấu giải từ ' + date(history.at(-1).date) +
      ' đến ' + date(history[0].date) + '. Đồng bộ ' + escapeHtml(new Intl.DateTimeFormat("vi-VN", {
        timeZone: "Asia/Ho_Chi_Minh", dateStyle: "short",
      }).format(new Date(syncedAt))) + '. Gợi ý cấm và chọn trong Đấu giải dùng toàn bộ kho. Trọng số giảm một nửa mỗi 45 ngày tính từ ván mới nhất. Thống kê cặp ảnh hưởng tối đa 0,5 điểm trong bàn Đấu giải, với ít nhất 10 ván và 3 đội sử dụng tướng. ' +
      'Bộ lọc chỉ đổi số liệu hiển thị. ' +
      '<a href="' + escapeHtml(source) + '" target="_blank" rel="noopener">Dữ liệu Liquipedia qua ATG</a>';
    $("esports-filters").hidden = false;
    updateEsportsView();
  }
  Promise.allSettled([loadEsports("./esports-games.json"),
    loadEsports("https://raw.githubusercontent.com/voliad/ho-tro-ban-pick/main/app/draft/esports-games.json")]).then(() => {
    if (!esportsSnapshot) $("esports-source").textContent = "Dữ liệu từng ván đấu giải hiện chưa tải được.";
  });
  setInterval(tick, 200);
})();

