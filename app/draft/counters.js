window.DRAFT_COUNTERS = {
  contributed: { "Đi rừng": { astrid: ["rourke"] } },
  sources: {
    "Tổng hợp Qzadd · 06/12/2026": "1217619107438461",
    "Tà Thần": "1079347884598918",
    "Đi rừng": "1087508920449481",
    "Đường giữa": "1120083460525360",
    "Xạ thủ": "1127902569743449",
    "Trợ thủ": "1161261193074253"
  },
  mechanics: {
    ata: {
      maloch: "Dùng Luyện Ngục để vượt địa hình do thuyền của Ata tạo ra hoặc hỗ trợ đồng đội thoát kèo.",
    },
    aya: {
      aleister: "Dùng chiêu cuối khóa tướng đang chở Aya để ngắt pha lao vào.",
      arum: "Giữ Thú Khốn để bắt tướng đang chở Aya khi đối thủ áp sát.",
    },
  },
  // Each row reads from the perspective of the player facing the center hero.
  lanes: {
    "Tà Thần": {
      florentino: [["marja", "murad", "ryoma", "airi"], ["skud", "omen", "qi", "yena"]],
      marja: [["murad", "qi", "ryoma", "biron"], ["florentino", "omen", "volkath", "airi"]],
      qi: [["omen", "florentino", "skud", "airi"], ["murad", "marja", "yena"]],
      yena: [["florentino", "qi", "skud", "taara"], ["ryoma", "airi", "omen"]],
      ryoma: [["omen", "charlotte", "richter"], ["kilgroth", "marja", "florentino", "murad"]],
      murad: [["omen", "qi", "ryoma"], ["marja", "florentino", "airi", "allain"]],
      omen: [["florentino", "mina", "marja", "charlotte"], ["ryoma", "murad", "volkath", "biron", "qi"]],
      volkath: [["omen", "marja", "arum", "taara"], ["yena", "billow", "qi", "zata", "ryoma", "florentino"]],
      airi: [["omen", "murad", "marja"], ["taara", "florentino", "veres", "qi"]],
      biron: [["omen", "florentino", "charlotte"], ["richter", "taara", "marja"]],
      taara: [["florentino", "hayate", "maloch", "airi"], ["qi", "yena", "marja"]],
      richter: [["omen", "skud", "charlotte"], ["ryoma", "yena", "qi"]],
      skud: [["florentino", "hayate", "veres", "maloch", "omen"], ["bijan", "qi", "yena", "richter"]],
      bijan: [["skud", "florentino", "omen"], ["ryoma", "yena", "richter"]],
      veres: [["omen", "florentino", "airi"], ["skud", "roxie", "marja"]],
      zuka: [["omen", "qi", "lu-bo"], ["elandorr", "ryoma", "richter"]],
      lauriel: [["volkath", "ngo-khong", "murad", "richter"], ["florentino", "yena", "ryoma"]],
      hayate: [["murad", "ryoma", "charlotte"], ["skud", "airi", "omen", "florentino"]]
    },
    "Đi rừng": {
      sinestrea: [["astrid", "zephys", "elandorr"], ["tachi", "marja", "keera"]],
      nakroth: [["astrid", "zephys", "zuka"], ["murad", "keera", "elandorr"]],
      billow: [["elandorr", "butterfly", "zuka"], ["keera", "sinestrea", "aoi"]],
      elandorr: [["butterfly", "nakroth", "ryoma"], ["marja", "billow", "tachi", "11596"]],
      astrid: [["volkath", "11596", "butterfly", "billow"], ["sinestrea", "nakroth", "elandorr"]],
      zephys: [["taara", "butterfly", "tachi"], ["elandorr", "sinestrea", "billow", "nakroth"]],
      marja: [["elandorr", "nakroth", "murad"], ["tachi", "yan", "keera"]],
      keera: [["elandorr", "billow", "nakroth", "zephys"], ["astrid", "aoi", "sinestrea"]],
      butterfly: [["volkath", "nakroth", "tachi"], ["elandorr", "billow", "tamyn"]],
      ryoma: [["zephys", "zuka", "butterfly"], ["elandorr", "nakroth", "marja"]],
      volkath: [["nakroth", "keera", "zephys", "zuka"], ["11596", "astrid", "butterfly"]],
      zuka: [["butterfly", "taara", "astrid"], ["aoi", "billow", "elandorr", "nakroth"]],
      tamyn: [["billow", "elandorr", "butterfly"], ["nakroth", "keera", "zephys"]],
      "11596": [["volkath", "elandorr", "zephys", "marja"], ["keera", "billow", "sinestrea"]],
      aoi: [["zuka", "billow", "butterfly"], ["sinestrea", "keera", "tamyn"]],
      tachi: [["elandorr", "marja", "nakroth"], ["taara", "butterfly", "keera", "11596"]],
      yan: [["marja", "elandorr", "nakroth"], ["zuka", "billow", "sinestrea"]],
      taara: [["tachi", "marja", "elandorr"], ["11596", "zephys", "zuka"]]
    },
    "Đường giữa": {
      alice: [["liliana", "lorion", "kahlii", "raz"], ["zata", "tulen", "iggy"]],
      rouie: [["lorion", "liliana", "annette", "raz"], ["iggy", "yue", "krixi"]],
      zata: [["annette", "liliana", "alice", "azzenka"], ["goverra", "lorion", "iggy"]],
      annette: [["gildur", "yue", "liliana", "kahlii"], ["zata", "ilumia", "krixi"]],
      yue: [["gildur", "iggy", "kahlii"], ["ilumia", "krixi", "dieu-thuyen", "azzenka"]],
      iggy: [["tulen", "zata", "gildur", "liliana"], ["mganga", "ilumia", "dieu-thuyen"]],
      lorion: [["zata", "liliana", "mganga"], ["rouie", "tulen", "gildur"]],
      liliana: [["yue", "goverra", "raz"], ["dieu-thuyen", "rouie", "annette"]],
      "flowborn-2": [["kahlii", "tulen", "lorion"], ["gildur", "rouie", "annette"]],
      kahlii: [["zata", "liliana", "raz"], ["flowborn-2", "yue", "annette"]],
      ignis: [["lauriel", "liliana", "raz", "sephera"], ["mganga", "rouie", "natalya"]],
      "dieu-thuyen": [["alice", "lauriel", "liliana", "yue"], ["veera", "ilumia", "ignis"]],
      mganga: [["iggy", "ignis", "natalya", "lauriel"], ["lorion", "goverra", "gildur"]],
      jinna: [["alice", "azzenka", "heino"], ["zata", "goverra", "veera"]],
      gildur: [["lorion", "flowborn-2", "mganga"], ["annette", "yue", "ilumia"]],
      azzenka: [["yue", "alice", "annette", "kahlii"], ["dyadia", "zata", "rouie", "jinna"]],
      natalya: [["liliana", "ignis", "annette"], ["mganga", "lorion", "rouie"]],
      raz: [["gildur", "zata", "goverra"], ["iggy", "ignis", "alice"]],
      ilumia: [["tulen", "gildur", "yue", "kahlii"], ["aleister", "bonnie", "veera"]],
      tulen: [["krixi", "lorion", "alice", "lauriel"], ["iggy", "ilumia", "goverra"]],
      heino: [["liliana", "lauriel", "natalya"], ["goverra", "lorion", "jinna", "zata", "rouie"]],
      krixi: [["yue", "alice", "gildur", "kahlii"], ["tulen", "dieu-thuyen", "ilumia"]],
      lauriel: [["liliana", "alice", "rouie", "annette"], ["ignis", "mganga", "goverra"]],
      goverra: [["heino", "tulen", "lorion", "mganga"], ["raz", "gildur", "liliana"]],
      veera: [["alice", "lorion", "jinna"], ["raz", "aleister", "krixi"]],
      aleister: [["alice", "ilumia", "gildur", "annette"], ["lauriel", "heino", "raz"]],
      sephera: [["liliana", "raz", "lorion"], ["ilumia", "mganga", "ignis"]],
      aya: [["rouie", "mganga", "lauriel", "natalya"], ["iggy", "gildur", "dieu-thuyen"]],
      maloch: [["liliana", "annette", "tulen"], ["alice", "jinna", "lorion"]],
      dyadia: [["azzenka", "liliana", "alice"], ["yue", "iggy", "gildur"]]
    },
    "Xạ thủ": {
      flowborn: [["violet", "stuart", "elsu"], ["capheny", "hayate", "wisp"]],
      violet: [["stuart", "valhein", "elsu"], ["fennik", "flowborn", "elandorr"]],
      elandorr: [["valhein", "stuart", "violet"], ["hayate", "fennik", "flowborn"]],
      hayate: [["elandorr", "capheny", "flowborn"], ["laville", "fennik", "yorn"]],
      capheny: [["stuart", "wisp", "flowborn", "valhein", "elsu"], ["fennik", "laville", "hayate"]],
      stuart: [["erin", "elsu", "hayate"], ["fennik", "elandorr", "valhein"]],
      wisp: [["valhein", "telannas", "flowborn", "elsu"], ["capheny", "fennik", "laville"]],
      elsu: [["valhein", "elandorr", "stuart"], ["thorne", "capheny", "flowborn"]],
      slimz: [["valhein", "elandorr", "flowborn"], ["elsu", "thorne", "laville"]],
      telannas: [["stuart", "flowborn", "elsu"], ["fennik", "valhein", "capheny", "hayate"]],
      moren: [["valhein", "stuart", "elsu"], ["thorne", "flowborn", "capheny"]],
      valhein: [["telannas", "fennik", "stuart"], ["elsu", "elandorr", "capheny"]],
      thorne: [["stuart", "valhein", "flowborn", "elsu"], ["yorn", "celica", "capheny"]],
      laville: [["hayate", "valhein", "flowborn", "capheny"], ["elsu", "thorne", "celica"]],
      fennik: [["stuart", "elandorr", "capheny", "hayate"], ["celica", "valhein", "thorne"]],
      erin: [["valhein", "flowborn", "elandorr"], ["stuart", "fennik", "thorne"]],
      bright: [["stuart", "flowborn", "elsu"], ["celica", "thorne", "laville"]],
      "11596": [["elandorr", "flowborn", "hayate"], ["capheny", "valhein", "laville"]]
    },
    "Trợ thủ": {
      dolia: [["krizzix", "enzo", "zip", "grakk"], ["teemee", "chaugnar", "thane"]],
      ybneth: [["chaugnar", "enzo", "baldum"], ["teemee", "dyadia", "krizzix", "ming"]],
      maloch: [["krizzix", "enzo", "thane", "wiro"], ["cresht", "toro", "arduin"]],
      dyadia: [["krizzix", "enzo", "zip", "grakk"], ["annette", "arthur", "taara"]],
      cresht: [["maloch", "ybneth", "baldum"], ["teemee", "alice", "annette"]],
      toro: [["maloch", "chaugnar", "thane"], ["krizzix", "alice", "dyadia", "teemee", "enzo"]],
      enzo: [["toro", "cresht", "arduin", "grakk"], ["ybneth", "dolia", "maloch", "ming", "dyadia"]],
      teemee: [["ybneth", "dolia", "toro", "cresht", "baldum"], ["krizzix", "arduin", "arthur"]],
      alice: [["toro", "krizzix", "cresht", "enzo"], ["dyadia", "annette", "ming"]],
      rouie: [["ybneth", "toro", "krizzix"], ["dolia", "teemee", "annette"]],
      krizzix: [["toro", "chaugnar", "thane", "teemee", "ybneth"], ["dolia", "dyadia", "ming", "rouie"]],
      annette: [["toro", "cresht", "thane", "enzo"], ["lumburr", "grakk", "krizzix"]],
      chaugnar: [["maloch", "dolia", "baldum"], ["grakk", "ybneth", "krizzix"]],
      wiro: [["maloch", "chaugnar", "thane"], ["krizzix", "enzo", "teemee"]],
      thane: [["maloch", "teemee", "chaugnar"], ["krizzix", "baldum", "wiro"]],
      omega: [["maloch", "toro", "enzo"], ["gildur", "thane", "rouie"]],
      arduin: [["maloch", "ybneth", "thane"], ["alice", "enzo", "teemee"]],
      mina: [["maloch", "ybneth", "toro"], ["annette", "alice", "dyadia"]],
      grakk: [["chaugnar", "toro", "zip"], ["ming", "dyadia", "helen"]],
      xeniel: [["maloch", "ybneth", "toro"], ["lumburr", "arum", "roxie"]],
      zip: [["maloch", "ybneth", "toro"], ["arum", "dyadia", "dolia", "grakk"]],
      baldum: [["maloch", "toro", "thane"], ["teemee", "ybneth", "cresht"]],
      arthur: [["maloch", "ybneth", "toro"], ["alice", "annette", "gildur"]],
      helen: [["krizzix", "maloch", "ybneth", "toro"], ["gildur", "annette", "alice"]]
    }
  }
};

// Featured pages supplement the lane charts; retain both directions when the album disagrees.
// good groups: 1/2/3 stars; bad groups: 3/2/1 skulls. Center portrait is the opponent.
window.DRAFT_COUNTERS.featured = {
  source: "https://www.facebook.com/share/p/1BtUtrFXRk/",
  published: "2026-12-06",
  // User confirmed these previously uncertain portraits in chat on 2026-12-09.
  portraitConfirmations: { "1": ["tachi"], "2": ["goverra", "stuart", "heino"] },
  rows: [
    { page: 1, lane: "Đi rừng", target: "keera", good: [["aoi"], ["billow"], ["elandorr"]], bad: [["astrid"], ["sinestrea"], ["volkath"]] },
    { page: 1, lane: "Đi rừng", target: "trieu-van", good: [["florentino", "allain"], ["biron"], ["keera", "marja"]], bad: [["capheny"], ["skud"], ["qi"]] },
    { page: 1, lane: "Đi rừng", target: "sinestrea", good: [["billow"], ["11596"], ["tachi"]], bad: [["flowborn"], ["capheny"], ["wisp"]] },
    { page: 1, lane: "Đi rừng", target: "astrid", good: [["aoi"], ["keera", "billow"], ["11596"]], bad: [["elandorr"], ["tamyn"], ["tachi"]] },
    { page: 1, lane: "Đi rừng", target: "amily", good: [["sinestrea"], ["keera"], ["tachi"]], bad: [["11596"], ["billow"], ["trieu-van"]] },
    { page: 1, lane: "Tà Thần", target: "11596", good: [["taara"], ["marja"], ["amily"]], bad: [["astrid"], ["billow"], ["sinestrea"]] },
    { page: 2, lane: "Tà Thần", target: "kilgroth", good: [["heino"], ["sinestrea"], ["omen", "marja"]], bad: [["goverra"], ["skud"], ["richter"]] },
    { page: 2, lane: "Đi rừng", target: "darcy", good: [["florentino", "liliana"], ["annette"], ["chaugnar"]], bad: [["elandorr"], ["goverra"], ["tamyn"]] },
    { page: 2, lane: "Đường giữa", target: "evita", good: [["lorion"], ["mganga"], ["yue"]], bad: [["ilumia"], ["goverra"], ["ignis"]] },
    { page: 2, lane: "Đường giữa", target: "preyta", good: [["raz"], ["yue"], ["liliana"]], bad: [["goverra"], ["ilumia"], ["krixi"]] },
    { page: 2, lane: "Đường giữa", target: "dirak", good: [["yue"], ["liliana"], ["lorion"]], bad: [["kahlii"], ["ilumia"], ["iggy"]] },
    { page: 2, lane: "Đường giữa", target: "erin", good: [["raz"], ["yue"], ["goverra"]], bad: [["stuart"], ["ilumia"], ["preyta"]] }
  ]
};
for (const { lane, target, good, bad } of window.DRAFT_COUNTERS.featured.rows) {
  const previous = window.DRAFT_COUNTERS.lanes[lane][target] ?? [[], []];
  window.DRAFT_COUNTERS.lanes[lane][target] = [good, bad].map((groups, index) =>
    [...new Set([...previous[index], ...groups.flat()])]);
}
