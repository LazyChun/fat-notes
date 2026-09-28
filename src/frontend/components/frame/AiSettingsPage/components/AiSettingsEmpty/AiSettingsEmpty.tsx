import React from "react";
import styles from "./AiSettingsEmpty.less";

interface AiSettingsEmptyProps {
  description?: string;
}

const INK = "#071018";
const SKIN = "#f0d2c0";
const HAIR = "#121a28";
const NEON = "#2de2e6";
const MAGENTA = "#ff2bd6";
const JACKET = "#162033";
const JACKET_DARK = "#0c1422";
const PANTS = "#1b2740";
const BOOT = "#0c121c";
const GLOVE = "#101826";

const AiSettingsEmpty: React.FC<AiSettingsEmptyProps> = ({ description }) => {
  return (
    <div className={styles.empty}>
      <div className={styles.stage}>
        <svg
          className={styles.character}
          viewBox="0 0 260 340"
          role="img"
          aria-label={description || "empty"}
        >
          <ellipse cx="130" cy="318" rx="70" ry="12" fill="rgba(45, 226, 230, 0.16)" />
          <ellipse
            className={styles.shadow}
            cx="130"
            cy="318"
            rx="58"
            ry="7"
            fill="none"
            stroke={NEON}
            strokeWidth="2"
          />
          <circle
            className={styles.halo}
            cx="130"
            cy="188"
            r="96"
            fill="none"
            stroke={NEON}
            strokeWidth="1.2"
            strokeDasharray="5 9"
            opacity="0.55"
          />
          <circle
            className={styles.haloInner}
            cx="130"
            cy="188"
            r="78"
            fill="none"
            stroke={MAGENTA}
            strokeWidth="1"
            strokeDasharray="2 8"
            opacity="0.4"
          />

          <g className={styles.bob}>
            <g transform="translate(108 214)">
              <g className={styles.legLeft}>
                <rect
                  x="-11"
                  y="0"
                  width="22"
                  height="58"
                  rx="8"
                  fill={PANTS}
                  stroke={INK}
                  strokeWidth="3"
                />
                <rect x="-11" y="18" width="22" height="3" fill={NEON} />
                <path
                  d="M-16 58 H18 L22 70 H-10 Z"
                  fill={BOOT}
                  stroke={INK}
                  strokeWidth="3"
                  strokeLinejoin="round"
                />
                <path d="M-12 68 H20" stroke={NEON} strokeWidth="3" strokeLinecap="round" />
              </g>
            </g>
            <g transform="translate(152 214)">
              <g className={styles.legRight}>
                <rect
                  x="-11"
                  y="0"
                  width="22"
                  height="58"
                  rx="8"
                  fill={PANTS}
                  stroke={INK}
                  strokeWidth="3"
                />
                <rect x="-11" y="18" width="22" height="3" fill={MAGENTA} />
                <path
                  d="M-18 58 H16 L10 70 H-22 Z"
                  fill={BOOT}
                  stroke={INK}
                  strokeWidth="3"
                  strokeLinejoin="round"
                />
                <path d="M-20 68 H12" stroke={NEON} strokeWidth="3" strokeLinecap="round" />
              </g>
            </g>

            <path
              d="M84 154 L74 172 L82 224 Q130 240 178 224 L186 172 L176 154 Q130 140 84 154 Z"
              fill={JACKET}
              stroke={INK}
              strokeWidth="3"
              strokeLinejoin="round"
            />
            <path
              d="M104 156 L130 176 L156 156"
              fill="none"
              stroke={NEON}
              strokeWidth="2.5"
              strokeLinecap="round"
            />
            <rect
              x="110"
              y="184"
              width="40"
              height="26"
              rx="4"
              fill={JACKET_DARK}
              stroke={NEON}
              strokeWidth="1.6"
            />
            <circle className={styles.core} cx="130" cy="197" r="6" fill={NEON} />
            <path
              d="M92 190 H108 M152 190 H168 M100 210 H116"
              stroke={MAGENTA}
              strokeWidth="1.6"
              strokeLinecap="round"
              opacity="0.85"
            />

            <g transform="translate(98 146)">
              <g className={styles.armLeft}>
                <rect
                  x="-13"
                  y="0"
                  width="26"
                  height="62"
                  rx="10"
                  fill={JACKET}
                  stroke={INK}
                  strokeWidth="3"
                />
                <rect x="-13" y="36" width="26" height="8" fill={NEON} />
                <circle
                  cx="0"
                  cy="68"
                  r="12"
                  fill={GLOVE}
                  stroke={INK}
                  strokeWidth="3"
                />
                <circle cx="0" cy="68" r="4" fill={NEON} />
              </g>
            </g>
            <g transform="translate(162 146)">
              <g className={styles.armRight}>
                <rect
                  x="-13"
                  y="0"
                  width="26"
                  height="62"
                  rx="10"
                  fill={JACKET}
                  stroke={INK}
                  strokeWidth="3"
                />
                <rect x="-13" y="36" width="26" height="8" fill={MAGENTA} />
                <circle
                  cx="0"
                  cy="68"
                  r="12"
                  fill={GLOVE}
                  stroke={INK}
                  strokeWidth="3"
                />
                <circle cx="0" cy="68" r="4" fill={NEON} />
              </g>
            </g>

            <g transform="translate(130 136)">
              <g className={styles.head}>
                <ellipse cx="0" cy="-8" rx="14" ry="10" fill={SKIN} />
                <ellipse cx="0" cy="-58" rx="52" ry="46" fill="#0a1018" />
                <circle cx="0" cy="-46" r="44" fill={SKIN} stroke={INK} strokeWidth="3" />
                <path
                  d="M-46 -48
                     C-44 -90, -16 -100, 0 -98
                     C16 -100, 44 -90, 46 -48
                     C34 -36, 14 -34, 0 -36
                     C-14 -34, -34 -36, -46 -48Z"
                  fill={HAIR}
                />
                <path
                  d="M-34 -78 C-18 -70, -8 -86, 2 -74"
                  fill="none"
                  stroke={NEON}
                  strokeWidth="3"
                  strokeLinecap="round"
                />
                <path
                  d="M8 -96 L14 -112"
                  stroke={NEON}
                  strokeWidth="3"
                  strokeLinecap="round"
                />
                <circle cx="15" cy="-114" r="4.5" fill={MAGENTA} stroke={INK} strokeWidth="1.5" />
                <rect x="28" y="-58" width="10" height="16" rx="3" fill={JACKET_DARK} stroke={NEON} strokeWidth="1.5" />
                <circle cx="33" cy="-50" r="2" fill={MAGENTA} />

                <g className={styles.visor}>
                  <rect
                    x="-30"
                    y="-58"
                    width="60"
                    height="18"
                    rx="9"
                    fill="#061018"
                    stroke={NEON}
                    strokeWidth="2"
                  />
                  <rect
                    className={styles.visorShine}
                    x="-24"
                    y="-54"
                    width="14"
                    height="10"
                    rx="4"
                    fill="#8efbff"
                  />
                </g>
                <path
                  d="M-10 -22 H10"
                  fill="none"
                  stroke={INK}
                  strokeWidth="2.5"
                  strokeLinecap="round"
                />
              </g>
            </g>
          </g>
        </svg>
      </div>
      {description ? <div className={styles.desc}>{description}</div> : null}
    </div>
  );
};

export default AiSettingsEmpty;
