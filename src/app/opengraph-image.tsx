import { readFile } from "node:fs/promises";
import { join } from "node:path";
import { ImageResponse } from "next/og";

export const alt = "Kanbanary: quadros, colunas e cards para times pequenos.";
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

const BRAND = "#4f46e5";
const BRAND_STRONG = "#4338ca";
const FOREGROUND = "#18181b";
const MUTED = "#71717a";

const LABELS = {
  UX: { background: "#f3e8ff", color: "#6e11b0" },
  API: { background: "#dcfce7", color: "#016630" },
  Front: { background: "#dbeafe", color: "#193cb8" },
};

type PreviewCard = {
  title: string;
  label?: keyof typeof LABELS;
  assignee?: { initials: string; color: string };
  done?: boolean;
};

const COLUMNS: { title: string; count: number; cards: PreviewCard[] }[] = [
  {
    title: "A fazer",
    count: 3,
    cards: [
      {
        title: "Revisar onboarding",
        label: "UX",
        assignee: { initials: "MA", color: "#0069a8" },
      },
      { title: "Exportar quadro em CSV", label: "API" },
    ],
  },
  {
    title: "Fazendo",
    count: 2,
    cards: [
      {
        title: "Tela de membros",
        label: "Front",
        assignee: { initials: "JS", color: "#bb4d00" },
      },
      {
        title: "Migrar etiquetas",
        assignee: { initials: "RL", color: "#c70036" },
      },
    ],
  },
  {
    title: "Feito",
    count: 8,
    cards: [
      { title: "Login e cadastro", done: true },
      { title: "Criar workspace", done: true },
    ],
  },
];

const fontsDir = join(process.cwd(), "src/assets/fonts");

export default async function OpengraphImage() {
  const [medium, semiBold] = await Promise.all([
    readFile(join(fontsDir, "Geist-Medium.ttf")),
    readFile(join(fontsDir, "Geist-SemiBold.ttf")),
  ]);

  return new ImageResponse(
    <div
      style={{
        width: "100%",
        height: "100%",
        position: "relative",
        display: "flex",
        background: BRAND,
        color: "#ffffff",
        fontFamily: "Geist",
      }}
    >
      <Heading />
      <Board />
    </div>,
    {
      ...size,
      fonts: [
        { name: "Geist", data: medium, weight: 500, style: "normal" },
        { name: "Geist", data: semiBold, weight: 600, style: "normal" },
      ],
    },
  );
}

function Heading() {
  return (
    <div
      style={{
        position: "absolute",
        top: 72,
        left: 0,
        right: 0,
        display: "flex",
        flexDirection: "column",
        alignItems: "center",
        gap: 20,
      }}
    >
      <div style={{ display: "flex", alignItems: "center", gap: 24 }}>
        <LogoTile />
        <div
          style={{
            fontSize: 84,
            fontWeight: 600,
            letterSpacing: -2.52,
            lineHeight: 1,
          }}
        >
          Kanbanary
        </div>
      </div>
      <div
        style={{
          display: "flex",
          flexDirection: "column",
          alignItems: "center",
          fontSize: 36,
          fontWeight: 500,
          lineHeight: 1.25,
          color: "rgba(255,255,255,0.88)",
        }}
      >
        <span>Quadros, colunas e cards</span>
        <span>para times pequenos</span>
      </div>
    </div>
  );
}

function LogoTile() {
  return (
    <div
      style={{
        width: 88,
        height: 88,
        padding: 18,
        borderRadius: 20,
        background: "#ffffff",
        display: "flex",
        alignItems: "flex-end",
        gap: 6,
      }}
    >
      {["100%", "66%", "40%"].map((height) => (
        <div
          key={height}
          style={{ flex: 1, height, borderRadius: 3, background: BRAND }}
        />
      ))}
    </div>
  );
}

function Board() {
  return (
    <div
      style={{
        position: "absolute",
        top: 368,
        left: 126,
        display: "flex",
        gap: 24,
      }}
    >
      {COLUMNS.map((column) => (
        <div
          key={column.title}
          style={{
            width: 300,
            height: 320,
            padding: 16,
            borderRadius: 18,
            background: BRAND_STRONG,
            display: "flex",
            flexDirection: "column",
            gap: 12,
          }}
        >
          <div
            style={{
              display: "flex",
              gap: 6,
              padding: "0 4px",
              fontSize: 20,
              fontWeight: 600,
            }}
          >
            <span>{column.title}</span>
            <span style={{ color: "rgba(255,255,255,0.7)", fontWeight: 500 }}>
              {column.count}
            </span>
          </div>
          {column.cards.map((card) => (
            <Card key={card.title} card={card} />
          ))}
        </div>
      ))}
    </div>
  );
}

function Card({ card }: { card: PreviewCard }) {
  const hasDetails = card.label !== undefined || card.assignee !== undefined;
  const done = card.done === true;

  return (
    <div
      style={{
        padding: 16,
        borderRadius: 12,
        background: "#ffffff",
        display: "flex",
        flexDirection: "column",
        gap: 12,
      }}
    >
      <div
        style={{
          fontSize: 20,
          fontWeight: 500,
          color: done ? MUTED : FOREGROUND,
          textDecoration: done ? "line-through" : "none",
        }}
      >
        {card.title}
      </div>
      {hasDetails && (
        <div
          style={{
            display: "flex",
            alignItems: "center",
            justifyContent: "space-between",
            height: 32,
          }}
        >
          {card.label ? (
            <span
              style={{
                padding: "3px 10px",
                borderRadius: 6,
                fontSize: 16,
                fontWeight: 600,
                ...LABELS[card.label],
              }}
            >
              {card.label}
            </span>
          ) : (
            <span />
          )}
          {card.assignee && (
            <span
              style={{
                width: 32,
                height: 32,
                borderRadius: 999,
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
                fontSize: 13,
                fontWeight: 600,
                color: "#ffffff",
                background: card.assignee.color,
              }}
            >
              {card.assignee.initials}
            </span>
          )}
        </div>
      )}
    </div>
  );
}
