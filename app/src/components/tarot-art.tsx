import { useId } from "react";

export function CelestialSymbol({
  kind = "star",
}: {
  kind?: "star" | "moon" | "sun" | "heart" | "wheel";
}) {
  return (
    <g fill="none" stroke="currentColor" strokeWidth="1.1">
      {kind === "star" && (
        <>
          <path d="M100 42 112 83 153 95 112 107 100 148 88 107 47 95 88 83Z" />
          <path
            d="m100 55 8 32 32 8-32 8-8 32-8-32-32-8 32-8Z"
            fill="currentColor"
            opacity=".18"
          />
          <circle cx="100" cy="95" r="36" strokeDasharray="1 6" />
        </>
      )}
      {kind === "moon" && (
        <>
          <path
            d="M116 44a51 51 0 1 0 26 87 47 47 0 0 1-26-87Z"
            fill="currentColor"
            opacity=".12"
          />
          <path d="M116 44a51 51 0 1 0 26 87 47 47 0 0 1-26-87Z" />
          <path d="m137 51 3 10 10 3-10 3-3 10-3-10-10-3 10-3Z" />
          <circle cx="150" cy="97" r="2" />
        </>
      )}
      {kind === "sun" && (
        <>
          <circle cx="100" cy="95" r="31" />
          <circle cx="100" cy="95" r="26" opacity=".4" />
          {Array.from({ length: 16 }, (_, i) => (
            <path
              key={i}
              transform={`rotate(${i * 22.5} 100 95)`}
              d="M100 57V39m-3 6 3-8 3 8"
            />
          ))}
          <path d="M85 92q5-4 10 0m10 0q5-4 10 0M91 108q9 7 18 0" />
        </>
      )}
      {kind === "heart" && (
        <>
          <path d="M100 134 62 96C31 57 80 38 100 70c20-32 69-13 38 26Z" />
          <circle cx="100" cy="90" r="58" strokeDasharray="1 5" />
          <path d="M100 134v24m-10-10h20M100 45V30m-6 8h12" />
        </>
      )}
      {kind === "wheel" && (
        <>
          <circle cx="100" cy="95" r="52" />
          <circle cx="100" cy="95" r="44" />
          <circle cx="100" cy="95" r="24" />
          {Array.from({ length: 12 }, (_, i) => (
            <g key={i} transform={`rotate(${i * 30} 100 95)`}>
              <path d="M100 51v20" />
              <circle cx="100" cy="47" r="1" fill="currentColor" />
            </g>
          ))}
          <path d="m100 78 4 13 13 4-13 4-4 13-4-13-13-4 13-4Z" />
        </>
      )}
    </g>
  );
}

export function TarotCard({
  kind = "star",
  name = "A Estrela",
  numeral = "XVII",
  className = "",
  back = false,
}: {
  kind?: "star" | "moon" | "sun" | "heart" | "wheel";
  name?: string;
  numeral?: string;
  className?: string;
  back?: boolean;
}) {
  const id = useId().replaceAll(":", "");
  return (
    <svg
      viewBox="0 0 220 360"
      className={`tarot-card ${className}`}
      role="img"
      aria-label={
        back ? "Verso de uma carta de Tarot" : `Carta ilustrada: ${name}`
      }
    >
      <defs>
        <linearGradient id={id} x1="0" y1="0" x2="1" y2="1">
          <stop stopColor="#3b254c" />
          <stop offset=".55" stopColor="#1c122c" />
          <stop offset="1" stopColor="#2c1b3e" />
        </linearGradient>
        <pattern
          id={`${id}p`}
          width="12"
          height="12"
          patternUnits="userSpaceOnUse"
        >
          <path
            d="M0 12 12 0M-6 6 6-6M6 18 18 6"
            stroke="#d4af37"
            strokeWidth=".3"
            opacity=".12"
          />
        </pattern>
      </defs>
      <rect
        x="1"
        y="1"
        width="218"
        height="358"
        rx="12"
        fill={`url(#${id})`}
        stroke="#c7a665"
        strokeWidth="1.4"
      />
      <rect
        x="10"
        y="10"
        width="200"
        height="340"
        rx="6"
        fill={`url(#${id}p)`}
        stroke="#b79b65"
        strokeWidth=".6"
      />
      <path
        d="M20 48V20h28M172 20h28v28M20 312v28h28m124 0h28v-28"
        stroke="#dcc18a"
        fill="none"
        strokeWidth="1"
      />
      <g color="#dbc18b">
        <path d="m110 20 3 6-3 6-3-6Z" fill="currentColor" />
        {back ? (
          <g transform="translate(10 85)">
            <ellipse
              cx="100"
              cy="95"
              rx="73"
              ry="100"
              fill="none"
              stroke="currentColor"
              strokeWidth=".7"
            />
            <ellipse
              cx="100"
              cy="95"
              rx="63"
              ry="88"
              fill="none"
              stroke="currentColor"
              strokeWidth=".5"
            />
            <CelestialSymbol kind="moon" />
          </g>
        ) : (
          <>
            <text
              x="110"
              y="52"
              textAnchor="middle"
              fill="currentColor"
              fontFamily="Cinzel,serif"
              fontSize="13"
              letterSpacing="3"
            >
              {numeral}
            </text>
            <path
              d="M35 250V134a75 75 0 0 1 150 0v116"
              stroke="currentColor"
              strokeWidth=".7"
              fill="none"
              opacity=".6"
            />
            <g transform="translate(10 60)">
              <CelestialSymbol kind={kind} />
            </g>
            <path
              d="m35 254 33-34 29 23 35-44 53 55M35 266q37-17 75 0t75 0M35 277q37-17 75 0t75 0"
              stroke="currentColor"
              fill="none"
              strokeWidth=".7"
              opacity=".7"
            />
            <text
              x="110"
              y="314"
              textAnchor="middle"
              fill="currentColor"
              fontFamily="Cinzel,serif"
              fontSize={name.length > 15 ? 10 : name.length > 11 ? 12 : 14}
              letterSpacing={name.length > 15 ? 0.6 : 1.6}
            >
              {name.toUpperCase()}
            </text>
          </>
        )}
        {[
          [38, 65],
          [180, 76],
          [28, 170],
          [190, 195],
          [51, 196],
          [169, 164],
          [80, 183],
          [146, 245],
        ].map(([x, y], i) => (
          <path
            key={i}
            d={`M${x - 3} ${y}h6m-3-3v6`}
            stroke="currentColor"
            strokeWidth=".6"
          />
        ))}
        <path d="m110 331 3 3-3 3-3-3Z" fill="currentColor" />
      </g>
    </svg>
  );
}

export function HeroArt() {
  return (
    <div
      className="hero-art"
      aria-label="Composição de cartas: A Lua, A Estrela e O Sol"
      role="img"
    >
      <div className="orbital orbital-one" />
      <div className="orbital orbital-two" />
      <span className="orbit-star star-one">✦</span>
      <span className="orbit-star star-two">✧</span>
      <span className="orbit-star star-three">✦</span>
      <span className="art-caption">INTUIÇÃO · PRESENÇA · POSSIBILIDADES</span>
      <div className="hero-cards" aria-hidden="true">
        <TarotCard
          kind="moon"
          name="A Lua"
          numeral="XVIII"
          className="card-left"
        />
        <TarotCard
          kind="sun"
          name="O Sol"
          numeral="XIX"
          className="card-right"
        />
        <TarotCard
          kind="star"
          name="A Estrela"
          numeral="XVII"
          className="card-center"
        />
      </div>
      <div className="art-footnote">
        <span /> UM ENCONTRO COM O SEU UNIVERSO <span />
      </div>
    </div>
  );
}
