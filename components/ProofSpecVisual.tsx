"use client";

function extractInkHex(inkColor: string): string {
  const match = inkColor.match(/#[0-9a-fA-F]{6}/);
  return match ? match[0] : "#C85A17";
}

export default function ProofSpecVisual({
  mockupUrl,
  orderCode,
  customerLabel,
  cupSize,
  inkColor,
  printPosition,
  isLocked,
  priority = false,
}: {
  mockupUrl: string | null;
  orderCode: string;
  customerLabel: string;
  cupSize: string;
  inkColor: string;
  printPosition: string;
  isLocked: boolean;
  priority?: boolean;
}) {
  if (mockupUrl) {
    return (
      <div className="relative bg-kraft-recess border-[1.5px] border-ink overflow-hidden aspect-[4/3] w-full flex items-center justify-center">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          src={mockupUrl}
          alt={`Mockup desain final ${orderCode} (${cupSize}, ${inkColor})`}
          width={640}
          height={480}
          fetchPriority={priority ? "high" : undefined}
          className="w-full h-full object-contain"
        />
        {isLocked ? (
          <span className="absolute top-3 right-3 ledger-num text-xs font-extrabold px-2 py-1 bg-emerald-safe text-white border border-ink">
            DIKUNCI FINAL
          </span>
        ) : null}
      </div>
    );
  }

  const inkHex = extractInkHex(inkColor);
  const isBowl = cupSize.toLowerCase().includes("bowl");
  const isBox = cupSize.toLowerCase().includes("box");

  return (
    <div className="relative bg-kraft-recess border-[1.5px] border-ink p-4 aspect-[4/3] w-full flex flex-col justify-between">
      <div className="flex items-center justify-between text-[11px] ledger-num text-muted">
        <span>PROOF DIELINE / {orderCode}</span>
        <span>{printPosition}</span>
      </div>

      <svg
        viewBox="0 0 420 220"
        width={420}
        height={220}
        role="img"
        aria-label={`Pratinjau cetak ${cupSize} dengan tinta ${inkColor} untuk ${orderCode}`}
        className="w-full h-auto max-h-[190px]"
      >
        {/* Measurement guide ticks */}
        <line x1="40" y1="20" x2="380" y2="20" stroke="#787269" strokeDasharray="4 4" strokeWidth="1" />
        <line x1="40" y1="200" x2="380" y2="200" stroke="#787269" strokeDasharray="4 4" strokeWidth="1" />

        {isBox ? (
          <g>
            <polygon
              points="100,66 210,36 320,66 210,96"
              fill="#D4AE84"
              stroke="#181A1B"
              strokeWidth="2.5"
            />
            <polygon
              points="100,66 210,96 202,182 108,150"
              fill="#C49A6C"
              stroke="#181A1B"
              strokeWidth="2.5"
            />
            <polygon
              points="210,96 320,66 312,150 202,182"
              fill="#B38758"
              stroke="#181A1B"
              strokeWidth="2.5"
            />
            <rect
              x="166"
              y="55"
              width="88"
              height="24"
              fill={inkHex}
              stroke="#181A1B"
              strokeWidth="1.5"
            />
            <text
              x="210"
              y="71"
              textAnchor="middle"
              fontSize="10"
              fontWeight="800"
              fill="#FFFFFF"
            >
              {orderCode}
            </text>
          </g>
        ) : isBowl ? (
          <g>
            <ellipse
              cx="210"
              cy="64"
              rx="105"
              ry="24"
              fill="#DFC09C"
              stroke="#181A1B"
              strokeWidth="2.5"
            />
            <path
              d="M105 64 L132 174 Q210 198 288 174 L315 64"
              fill="#C49A6C"
              stroke="#181A1B"
              strokeWidth="2.5"
            />
            <rect
              x="148"
              y="102"
              width="124"
              height="42"
              fill={inkHex}
              stroke="#181A1B"
              strokeWidth="2"
            />
            <text
              x="210"
              y="122"
              textAnchor="middle"
              fontSize="11"
              fontWeight="800"
              fill="#FFFFFF"
            >
              {customerLabel.slice(0, 18)}
            </text>
            <text
              x="210"
              y="137"
              textAnchor="middle"
              fontSize="9"
              fontWeight="700"
              fill="#F7F5F0"
            >
              {cupSize.toUpperCase()}
            </text>
          </g>
        ) : (
          <g>
            <path
              d="M150 38 L170 186 Q210 198 250 186 L270 38 Z"
              fill="#FFFFFF"
              stroke="#181A1B"
              strokeWidth="2.5"
            />
            <ellipse
              cx="210"
              cy="38"
              rx="60"
              ry="13"
              fill="#EFECE4"
              stroke="#181A1B"
              strokeWidth="2.5"
            />
            <path
              d="M158 92 L262 92 L256 144 L164 144 Z"
              fill={inkHex}
              stroke="#181A1B"
              strokeWidth="2"
            />
            <text
              x="210"
              y="115"
              textAnchor="middle"
              fontSize="11"
              fontWeight="800"
              fill="#FFFFFF"
            >
              {customerLabel.slice(0, 16)}
            </text>
            <text
              x="210"
              y="132"
              textAnchor="middle"
              fontSize="9"
              fontWeight="700"
              fill="#F7F5F0"
            >
              {cupSize.toUpperCase()}
            </text>
          </g>
        )}
      </svg>

      <div className="flex items-center justify-between gap-2 text-[11px] font-bold">
        <span className="inline-flex items-center gap-1.5 text-ink">
          <span
            aria-hidden="true"
            className="w-3.5 h-3.5 inline-block border border-ink"
            style={{ backgroundColor: inkHex }}
          />
          {inkColor}
        </span>
        <span className="ledger-num text-muted">
          {isLocked ? "STEMPEL FINAL AKTIF" : "MENUNGGU KUNCI KLIEN"}
        </span>
      </div>
    </div>
  );
}
