import type { Lesson } from "@/data/lessons";

export function OrigamiThumbnail({
  shape,
  color = "#b21e2b",
  className = "",
}: {
  shape: Lesson["shape"];
  color?: string;
  className?: string;
}) {
  const common = { fill: color, stroke: "#1e1715", strokeWidth: 1.2, strokeLinejoin: "round" as const };

  return (
    <svg className={`origami-thumbnail ${className}`} viewBox="0 0 320 220" role="img" aria-label={`${shape} origami illustration`}>
      <defs>
        <linearGradient id={`paper-${shape}`} x1="0" y1="0" x2="1" y2="1">
          <stop stopColor="#ffffff" stopOpacity=".32" />
          <stop offset="1" stopColor="#000000" stopOpacity=".08" />
        </linearGradient>
        <filter id={`shadow-${shape}`} x="-30%" y="-30%" width="160%" height="180%">
          <feDropShadow dx="0" dy="10" stdDeviation="8" floodOpacity=".16" />
        </filter>
      </defs>
      <ellipse cx="160" cy="185" rx="104" ry="15" fill="#2b201e" opacity=".09" />
      <g filter={`url(#shadow-${shape})`}>
        {shape === "crane" && (
          <>
            <polygon points="44,117 149,80 127,150" {...common} />
            <polygon points="276,74 157,97 190,151" {...common} />
            <polygon points="127,150 157,97 190,151 158,177" {...common} />
            <polygon points="181,121 224,46 213,132" {...common} />
            <polygon points="222,47 248,38 231,62" {...common} />
            <polygon points="126,149 82,175 143,166" {...common} />
          </>
        )}
        {shape === "butterfly" && (
          <>
            <polygon points="154,109 70,41 32,83 117,132" {...common} />
            <polygon points="117,130 52,143 93,190 157,121" {...common} />
            <polygon points="166,108 248,39 289,83 203,132" {...common} />
            <polygon points="203,130 270,143 226,190 164,121" {...common} />
            <polygon points="151,78 169,78 166,160 155,176" {...common} />
          </>
        )}
        {shape === "lotus" && (
          <>
            <polygon points="160,38 191,117 160,172 128,117" {...common} />
            <polygon points="85,71 145,121 142,177 78,135" {...common} />
            <polygon points="235,71 177,121 180,177 242,135" {...common} />
            <polygon points="28,120 132,140 160,183 67,176" {...common} />
            <polygon points="292,120 188,140 160,183 253,176" {...common} />
          </>
        )}
        {shape === "fox" && (
          <>
            <polygon points="74,52 132,77 91,111" {...common} />
            <polygon points="246,52 188,77 229,111" {...common} />
            <polygon points="132,77 188,77 229,111 160,187 91,111" {...common} />
            <polygon points="91,111 160,187 121,128" {...common} />
            <polygon points="229,111 160,187 199,128" {...common} />
            <polygon points="150,155 170,155 160,168" fill="#281d1b" />
          </>
        )}
        {shape === "rabbit" && (
          <>
            <polygon points="108,38 145,104 119,120 79,50" {...common} />
            <polygon points="212,38 175,104 201,120 241,50" {...common} />
            <polygon points="145,95 175,95 225,138 160,194 95,138" {...common} />
            <polygon points="95,138 160,194 126,126" {...common} />
            <polygon points="225,138 160,194 194,126" {...common} />
          </>
        )}
        {shape === "elephant" && (
          <>
            <polygon points="48,85 128,61 130,145 55,151" {...common} />
            <polygon points="272,85 192,61 190,145 265,151" {...common} />
            <polygon points="128,61 192,61 213,127 160,161 107,127" {...common} />
            <polygon points="145,133 175,133 169,196 151,196" {...common} />
            <polygon points="151,196 169,196 178,180" {...common} />
          </>
        )}
        {shape === "frog" && (
          <>
            <polygon points="80,74 137,92 112,132 43,119" {...common} />
            <polygon points="240,74 183,92 208,132 277,119" {...common} />
            <polygon points="137,73 183,73 219,145 160,177 101,145" {...common} />
            <polygon points="101,145 52,183 128,169" {...common} />
            <polygon points="219,145 268,183 192,169" {...common} />
          </>
        )}
        {shape === "star" && (
          <>
            <polygon points="160,25 180,91 160,117 140,91" {...common} />
            <polygon points="294,94 216,104 184,126 222,142" {...common} />
            <polygon points="244,202 190,151 160,140 174,181" {...common} />
            <polygon points="76,202 130,151 160,140 146,181" {...common} />
            <polygon points="26,94 104,104 136,126 98,142" {...common} />
            <polygon points="140,91 180,91 216,104 184,126 190,151 160,140 130,151 136,126 104,104" {...common} />
          </>
        )}
        {shape === "heart" && (
          <>
            <polygon points="160,190 54,92 88,45 160,87" {...common} />
            <polygon points="160,190 266,92 232,45 160,87" {...common} />
            <polygon points="88,45 147,51 160,87 110,97" {...common} />
            <polygon points="232,45 173,51 160,87 210,97" {...common} />
          </>
        )}
        {shape === "penguin" && (
          <>
            <polygon points="160,29 215,85 199,178 160,201 121,178 105,85" {...common} />
            <polygon points="160,54 192,94 181,168 160,187 139,168 128,94" fill="#f7f1e7" stroke="#1e1715" strokeWidth="1.2" />
            <polygon points="105,85 46,132 125,128" {...common} />
            <polygon points="215,85 274,132 195,128" {...common} />
            <polygon points="151,69 169,69 160,84" fill="#b88624" stroke="#1e1715" strokeWidth="1" />
          </>
        )}
        {(shape === "dragon" || shape === "boat") && (
          shape === "boat" ? (
            <>
              <polygon points="38,132 282,132 239,184 83,184" {...common} />
              <polygon points="160,33 160,132 260,132" {...common} />
              <polygon points="154,54 154,132 74,132" {...common} />
            </>
          ) : (
            <>
              <polygon points="31,103 106,60 136,110 83,137" {...common} />
              <polygon points="290,67 214,101 183,147 239,134" {...common} />
              <polygon points="107,61 164,84 214,101 183,147 121,150 83,137" {...common} />
              <polygon points="183,147 254,161 217,178 143,159" {...common} />
              <polygon points="214,101 229,45 245,93" {...common} />
              <polygon points="229,45 259,33 247,59" {...common} />
            </>
          )
        )}
        {shape === "crane" && (
          <g opacity=".5" fill={`url(#paper-${shape})`}>
            <polygon points="42,116 160,82 128,151" />
            <polygon points="160,82 278,74 190,152" />
          </g>
        )}
      </g>
    </svg>
  );
}
