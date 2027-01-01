// Contour lines follow four overlapping ridges, each sampled at an offset elevation.
const ridges = [
  [
    [0, 221],
    [74, 190],
    [101, 192],
    [153, 155],
    [201, 177],
    [275, 108],
    [298, 112],
    [344, 65],
    [363, 83],
    [384, 78],
    [440, 131],
    [503, 112],
    [601, 175],
  ],
  [
    [0, 241],
    [111, 190],
    [143, 205],
    [222, 147],
    [263, 165],
    [306, 152],
    [360, 197],
    [415, 144],
    [438, 158],
    [502, 86],
    [531, 102],
    [600, 74],
  ],
  [
    [0, 267],
    [128, 230],
    [177, 186],
    [232, 214],
    [286, 177],
    [306, 185],
    [344, 142],
    [373, 168],
    [418, 154],
    [488, 205],
    [540, 178],
    [600, 192],
  ],
  [
    [0, 300],
    [125, 251],
    [204, 268],
    [278, 221],
    [304, 222],
    [360, 202],
    [412, 231],
    [475, 164],
    [534, 206],
    [600, 143],
  ],
];
function line(points: number[][], offset: number, layer: number) {
  let path = "";
  for (let x = 0; x <= 600; x += 3) {
    const i = points.findIndex(([a]) => a >= x);
    const [x1, y1] = points[Math.max(0, i - 1)],
      [x2, y2] = points[i];
    const y =
      y1 +
      ((y2 - y1) * (x - x1)) / (x2 - x1 || 1) +
      offset * 5 +
      Math.sin(x / 8 + layer + offset * 0.3) * 1.9 +
      Math.sin(x / 27 + offset * 0.56) * 3;
    path += (x ? "L" : "M") + x + " " + y.toFixed(1);
  }
  return path;
}
export default function Terrain() {
  return (
    <svg className="terrain" viewBox="0 0 600 315" aria-hidden="true">
      <defs>
        <radialGradient id="aura">
          <stop stopColor="currentColor" stopOpacity=".24" />
          <stop offset="1" stopColor="currentColor" stopOpacity="0" />
        </radialGradient>
        <linearGradient id="fade">
          <stop stopColor="white" stopOpacity="0" />
          <stop offset=".32" stopColor="white" />
          <stop offset=".93" stopColor="white" />
          <stop offset="1" stopColor="white" stopOpacity="0" />
        </linearGradient>
        <mask id="horizon">
          <rect fill="url(#fade)" width="600" height="315" />
        </mask>
      </defs>
      <g mask="url(#horizon)">
        <circle cx="345" cy="96" r="210" fill="url(#aura)" />
        {[67, 102, 137, 172].map((r) => (
          <circle
            key={r}
            cx="345"
            cy="75"
            r={r}
            fill="none"
            stroke="currentColor"
            strokeWidth=".8"
            strokeDasharray={r % 2 ? "3 5" : "0"}
            opacity=".22"
          />
        ))}
        {Array.from({ length: 43 }, (_, i) => (
          <circle
            key={i}
            cx={(i * 113) % 595}
            cy={(i * 157) % 174}
            r={i % 3 === 0 ? 1.3 : 0.7}
            fill="currentColor"
            opacity={0.25 + (i % 4) * 0.13}
          />
        ))}
        {ridges.map((pts, i) => (
          <g key={i}>
            <path d={line(pts, 0, i) + " V320 H0Z"} fill="var(--sky)" />
            {Array.from({ length: 29 }, (_, k) => (
              <path
                key={k}
                d={line(pts, k, i)}
                stroke="currentColor"
                fill="none"
                strokeWidth={k === 0 ? 1.7 : 1}
                opacity={k === 0 ? 0.85 : 0.44 - k * 0.012}
              />
            ))}
          </g>
        ))}
        <path
          d="M106 233 Q137 213 178 196 C211 184 209 156 249 151 S292 128 310 116 L345 65"
          stroke="var(--white)"
          strokeWidth="2"
          fill="none"
          strokeLinecap="round"
          strokeDasharray="3 7"
        />
        {[
          [178, 196],
          [249, 151],
          [310, 116],
        ].map(([x, y]) => (
          <circle
            key={x}
            cx={x}
            cy={y}
            r="4"
            fill="var(--sky)"
            stroke="var(--white)"
            strokeWidth="2"
          />
        ))}
        <circle
          cx="345"
          cy="65"
          r="28"
          fill="var(--sky)"
          stroke="currentColor"
          strokeWidth="1.3"
        />
        <circle
          cx="345"
          cy="65"
          r="35"
          fill="none"
          stroke="currentColor"
          opacity=".55"
        />
        <path d="M329 81L339 59L361 49L351 71Z" fill="currentColor" />
        <path d="M329 81L345 65L351 71Z" fill="#189e87" />
        <circle cx="345" cy="65" r="3.3" fill="#12212c" />
      </g>
    </svg>
  );
}
