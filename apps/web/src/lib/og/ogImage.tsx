import {ImageResponse} from "next/og";

const OG_SIZE = {width: 1200, height: 630};

const FONT_FAMILY = "Montserrat";

// Google Fonts віддає TTF-субсет (а не woff2), якщо заданий &text= — саме це формат, який розуміє next/og (Satori).
async function loadGoogleFont(text: string, weight: 400 | 700): Promise<ArrayBuffer | null> {
    try {
        const url = `https://fonts.googleapis.com/css2?family=${FONT_FAMILY}:wght@${weight}&text=${encodeURIComponent(text)}`;
        const cssResponse = await fetch(url, {headers: {"User-Agent": "Mozilla/5.0"}});

        if (!cssResponse.ok) {
            return null;
        }

        const css = await cssResponse.text();
        const match = css.match(/src:\s*url\((.+?)\)\s*format\('(?:opentype|truetype)'\)/);

        if (!match) {
            return null;
        }

        const fontResponse = await fetch(match[1]);

        return fontResponse.ok ? await fontResponse.arrayBuffer() : null;
    } catch {
        return null;
    }
}

type OgCardOptions = {
    title: string;
    subtitle: string;
    image?: string | null;
};

// Генерує OG-картку 1200×630: постер ліворуч + бренд/назва/тип праворуч.
export async function renderOgImage({title, subtitle, image}: OgCardOptions) {
    const brand = "AniMan";
    const safeTitle = title.length > 90 ? `${title.slice(0, 89)}…` : title;
    const glyphs = `${brand}${safeTitle}${subtitle}·•—…0123456789 `;

    const [regular, bold] = await Promise.all([
        loadGoogleFont(glyphs, 400),
        loadGoogleFont(glyphs, 700),
    ]);

    const fonts = [
        regular ? {name: FONT_FAMILY, data: regular, weight: 400 as const, style: "normal" as const} : null,
        bold ? {name: FONT_FAMILY, data: bold, weight: 700 as const, style: "normal" as const} : null,
    ].filter((font): font is NonNullable<typeof font> => font !== null);

    return new ImageResponse(
        (
            <div
                style={{
                    display: "flex",
                    width: "100%",
                    height: "100%",
                    backgroundColor: "#12152e",
                    backgroundImage: "linear-gradient(135deg, #12152e 0%, #232a5c 100%)",
                    color: "#ffffff",
                    fontFamily: FONT_FAMILY,
                }}
            >
                {image ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img alt="" height={630} src={image} style={{width: 420, height: 630, objectFit: "cover"}} width={420} />
                ) : null}
                <div
                    style={{
                        display: "flex",
                        flex: 1,
                        flexDirection: "column",
                        justifyContent: "center",
                        gap: 28,
                        padding: 72,
                    }}
                >
                    <div style={{display: "flex", fontSize: 36, fontWeight: 700, color: "#aeb4ff", letterSpacing: 2}}>
                        {brand}
                    </div>
                    <div style={{display: "flex", fontSize: 60, fontWeight: 700, lineHeight: 1.12}}>{safeTitle}</div>
                    <div
                        style={{
                            display: "flex",
                            alignSelf: "flex-start",
                            backgroundColor: "rgba(174,180,255,0.16)",
                            borderRadius: 999,
                            padding: "8px 22px",
                            fontSize: 28,
                            color: "#e6e8ff",
                        }}
                    >
                        {subtitle}
                    </div>
                </div>
            </div>
        ),
        {
            width: OG_SIZE.width,
            height: OG_SIZE.height,
            fonts: fonts.length > 0 ? fonts : undefined,
            headers: {
                "Cache-Control": "public, max-age=86400, s-maxage=86400, stale-while-revalidate=604800",
            },
        },
    );
}
