/* Car emblems, drawn in code so they stay sharp at any size and need no image files.
   Five snakes, one per car, each with its own shape and colours:
   Venom — a dark pointed shield with two fangs and a drop; Viper — a red ring with a coiled snake;
   Cobra — a gold round badge with a hooded cobra; Mamba — a black diamond with a slim striking head;
   Python — a bronze hexagon with a heavy coil. */

const STYLE = {
  Venom:  { shape: "shield",  rim: "#7dff9a", rim2: "#1d6b33", field: "#0b0d0c", art: "#d9ffe3", word: "#7dff9a" },
  Viper:  { shape: "circle",  rim: "#ff3b30", rim2: "#7a0d08", field: "#121214", art: "#f2f2f2", word: "#ffffff" },
  Cobra:  { shape: "circle",  rim: "#f3c75a", rim2: "#8a6416", field: "#1a1408", art: "#f3c75a", word: "#f3c75a" },
  Mamba:  { shape: "diamond", rim: "#d8dde3", rim2: "#5a6068", field: "#050506", art: "#e8ecf0", word: "#e8ecf0" },
  Python: { shape: "hexagon", rim: "#d08a4a", rim2: "#6b3c14", field: "#17100a", art: "#e7a868", word: "#e7a868" },
};

function outline(g, shape, c, r) {
  g.beginPath();
  if (shape === "circle") g.arc(c, c, r, 0, Math.PI * 2);
  else if (shape === "diamond") { g.moveTo(c, c - r); g.lineTo(c + r * 0.92, c); g.lineTo(c, c + r); g.lineTo(c - r * 0.92, c); g.closePath(); }
  else if (shape === "hexagon") for (let i = 0; i < 6; i++) { const a = Math.PI / 6 + i * Math.PI / 3; g[i ? "lineTo" : "moveTo"](c + Math.cos(a) * r, c + Math.sin(a) * r); }
  else {                                                                       // pointed shield
    g.moveTo(c - r * 0.86, c - r * 0.82); g.lineTo(c + r * 0.86, c - r * 0.82);
    g.quadraticCurveTo(c + r * 0.9, c + r * 0.25, c, c + r);
    g.quadraticCurveTo(c - r * 0.9, c + r * 0.25, c - r * 0.86, c - r * 0.82);
  }
  g.closePath();
}

function art(g, name, c, s, col) {
  g.fillStyle = g.strokeStyle = col; g.lineCap = g.lineJoin = "round";
  if (name === "Venom") {                                                      // two fangs and a drop of venom
    for (const side of [-1, 1]) {
      g.beginPath(); g.moveTo(c + side * s * 0.36, c - s * 0.42);
      g.quadraticCurveTo(c + side * s * 0.34, c - s * 0.02, c + side * s * 0.12, c + s * 0.22);
      g.quadraticCurveTo(c + side * s * 0.2, c - s * 0.12, c + side * s * 0.12, c - s * 0.42); g.closePath(); g.fill();
    }
    g.beginPath(); g.moveTo(c, c - s * 0.12);
    g.bezierCurveTo(c + s * 0.17, c + s * 0.12, c + s * 0.12, c + s * 0.36, c, c + s * 0.36);
    g.bezierCurveTo(c - s * 0.12, c + s * 0.36, c - s * 0.17, c + s * 0.12, c, c - s * 0.12); g.fill();
  } else if (name === "Viper") {                                               // a snake in an S, head up and to the right
    g.lineWidth = s * 0.13;
    g.beginPath(); g.moveTo(c - s * 0.34, c + s * 0.4);
    g.bezierCurveTo(c + s * 0.45, c + s * 0.42, c + s * 0.4, c + s * 0.02, c, c);
    g.bezierCurveTo(c - s * 0.42, c - s * 0.02, c - s * 0.4, c - s * 0.4, c + s * 0.18, c - s * 0.38); g.stroke();
    g.beginPath(); g.ellipse(c + s * 0.27, c - s * 0.39, s * 0.15, s * 0.09, -0.15, 0, Math.PI * 2); g.fill();
    g.lineWidth = s * 0.03; g.beginPath(); g.moveTo(c + s * 0.4, c - s * 0.41); g.lineTo(c + s * 0.5, c - s * 0.44);
    g.moveTo(c + s * 0.5, c - s * 0.44); g.lineTo(c + s * 0.55, c - s * 0.4); g.moveTo(c + s * 0.5, c - s * 0.44); g.lineTo(c + s * 0.55, c - s * 0.49); g.stroke();
  } else if (name === "Cobra") {                                               // a hooded cobra rearing up, seen from the front
    g.beginPath(); g.moveTo(c - s * 0.06, c + s * 0.06);                       // its body, curving away below the hood
    g.lineWidth = s * 0.11;
    g.bezierCurveTo(c - s * 0.1, c + s * 0.3, c + s * 0.3, c + s * 0.3, c + s * 0.34, c + s * 0.44); g.stroke();
    g.beginPath();                                                             // the spread hood
    g.moveTo(c, c - s * 0.36);
    g.bezierCurveTo(c + s * 0.3, c - s * 0.36, c + s * 0.46, c - s * 0.08, c + s * 0.3, c + s * 0.1);
    g.quadraticCurveTo(c + s * 0.14, c + s * 0.2, c, c + s * 0.12);
    g.quadraticCurveTo(c - s * 0.14, c + s * 0.2, c - s * 0.3, c + s * 0.1);
    g.bezierCurveTo(c - s * 0.46, c - s * 0.08, c - s * 0.3, c - s * 0.36, c, c - s * 0.36); g.fill();
    g.beginPath(); g.ellipse(c, c - s * 0.4, s * 0.1, s * 0.12, 0, 0, Math.PI * 2); g.fill();   // the head on top
    g.fillStyle = "rgba(0,0,0,0.8)";
    for (const side of [-1, 1]) { g.beginPath(); g.ellipse(c + side * s * 0.045, c - s * 0.42, s * 0.022, s * 0.016, side * 0.5, 0, Math.PI * 2); g.fill(); }
    g.lineWidth = s * 0.035; g.strokeStyle = "rgba(0,0,0,0.7)";                // the spectacle marking on the hood
    for (const side of [-1, 1]) { g.beginPath(); g.arc(c + side * s * 0.1, c - s * 0.1, s * 0.07, 0, Math.PI * 2); g.stroke(); }
    g.strokeStyle = "#e0483b"; g.lineWidth = s * 0.022;                         // forked tongue
    g.beginPath(); g.moveTo(c, c - s * 0.3); g.lineTo(c, c - s * 0.22); g.lineTo(c - s * 0.03, c - s * 0.18); g.moveTo(c, c - s * 0.22); g.lineTo(c + s * 0.03, c - s * 0.18); g.stroke();
  } else if (name === "Mamba") {                                               // a long, slim body in an S, head striking forward
    g.lineWidth = s * 0.13;
    g.beginPath(); g.moveTo(c - s * 0.56, c + s * 0.34);
    g.bezierCurveTo(c - s * 0.1, c + s * 0.46, c - s * 0.1, c - s * 0.02, c - s * 0.32, c - s * 0.1);
    g.bezierCurveTo(c - s * 0.46, c - s * 0.16, c - s * 0.24, c - s * 0.36, c + s * 0.06, c - s * 0.22); g.stroke();
    g.beginPath();                                                             // long coffin-shaped head
    g.moveTo(c + s * 0.02, c - s * 0.3); g.lineTo(c + s * 0.36, c - s * 0.26); g.lineTo(c + s * 0.5, c - s * 0.18);
    g.lineTo(c + s * 0.36, c - s * 0.12); g.lineTo(c + s * 0.02, c - s * 0.14); g.closePath(); g.fill();
    g.fillStyle = "#050506"; g.beginPath(); g.arc(c + s * 0.3, c - s * 0.21, s * 0.03, 0, Math.PI * 2); g.fill();
  } else {                                                                     // Python: a thick coil
    g.lineWidth = s * 0.15;
    g.beginPath();
    for (let a = 0; a <= Math.PI * 3.3; a += 0.05) { const r = s * (0.08 + a * 0.034); const x = c + Math.cos(a) * r, y = c + Math.sin(a) * r; a ? g.lineTo(x, y) : g.moveTo(x, y); }
    g.stroke();
    const a = Math.PI * 3.3, r = s * (0.08 + a * 0.034);
    g.beginPath(); g.ellipse(c + Math.cos(a) * r, c + Math.sin(a) * r, s * 0.12, s * 0.09, a + Math.PI / 2, 0, Math.PI * 2); g.fill();
  }
}

/** An emblem as a square canvas with a clear background. */
export function drawBadge(name, size = 512) {
  const st = STYLE[name] || STYLE.Viper;
  const cv = document.createElement("canvas"); cv.width = cv.height = size;
  const g = cv.getContext("2d"), c = size / 2, R = size * 0.47;
  // metal rim with a light edge, then the dark field
  outline(g, st.shape, c, R);
  const rim = g.createLinearGradient(0, 0, size, size); rim.addColorStop(0, st.rim); rim.addColorStop(0.5, st.rim2); rim.addColorStop(1, st.rim);
  g.fillStyle = rim; g.fill();
  outline(g, st.shape, c, R * 0.86);
  const field = g.createRadialGradient(c, c * 0.8, 0, c, c, R); field.addColorStop(0, "#2a2a2e"); field.addColorStop(1, st.field);
  g.fillStyle = field; g.fill();
  g.save(); outline(g, st.shape, c, R * 0.86); g.clip();
  g.translate(0, -size * 0.06);                                                // the snake sits above the name
  art(g, name, c, size * 0.36, st.art);
  g.restore();
  // the name across the lower part
  const word = name.toUpperCase();
  let fs = size * 0.13; g.font = `900 italic ${fs}px system-ui, sans-serif`;
  const maxW = size * (st.shape === "diamond" ? 0.5 : 0.66);
  while (g.measureText(word).width > maxW && fs > 8) { fs -= 2; g.font = `900 italic ${fs}px system-ui, sans-serif`; }
  g.textAlign = "center"; g.textBaseline = "middle";
  const y = c + R * (st.shape === "shield" ? 0.5 : st.shape === "diamond" ? 0.48 : 0.6);
  g.lineWidth = fs * 0.22; g.strokeStyle = "rgba(0,0,0,0.85)"; g.strokeText(word, c, y);
  g.fillStyle = st.word; g.fillText(word, c, y);
  return cv;
}

/** A small picture of an emblem for menus. */
const urls = {};
export const badgeURL = (name) => (urls[name] ||= drawBadge(name, 96).toDataURL());
