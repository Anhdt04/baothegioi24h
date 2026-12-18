/**
 * Ảnh bìa minh hoạ (SVG) cho truyện chưa có ảnh thật.
 * Chọn cảnh theo thể loại và bảng màu theo id, nên mỗi truyện luôn ra cùng một hình.
 */
type Motif = 'city' | 'palace' | 'home' | 'peaks' | 'rain' | 'blossom' | 'stage';

const MOTIF_BY_CATEGORY: Record<string, Motif[]> = {
  romance: ['city', 'blossom'],
  drama: ['city', 'rain'],
  fantasy: ['peaks'],
  historical: ['palace', 'blossom'],
  comedy: ['stage'],
  thriller: ['rain'],
  family: ['home'],
  rebirth: ['palace', 'city'],
};

const PALETTES: Record<Motif, [string, string, string][]> = {
  city: [['#0f1b3a', '#c9506a', '#ffd2a6'], ['#2a2230', '#d0757a', '#ffe0c2'], ['#101820', '#c8102e', '#ffd166'], ['#1a1030', '#e0566e', '#ffc9a8']],
  palace: [['#3a0a12', '#d6453f', '#ffcf7a'], ['#2b0f22', '#b8455a', '#ffd9a0'], ['#30101a', '#c74a4a', '#ffd38a']],
  home: [['#26314f', '#f0a35c', '#ffe3a3']],
  peaks: [['#14213d', '#6b8fd6', '#e8f0ff']],
  rain: [['#0e1416', '#3f5a63', '#ffd36b'], ['#0c1218', '#47606e', '#ffcf70']],
  blossom: [['#2c3e57', '#9fb3cf', '#ffffff'], ['#4a1424', '#e07a8f', '#ffe6ec'], ['#3a1a2a', '#e58aa0', '#fff0f3']],
  stage: [['#3b1030', '#ff7a59', '#ffe066']],
};

export function coverArt(id: number, categorySlug: string | null | undefined) {
  const motifs = MOTIF_BY_CATEGORY[categorySlug ?? ''] ?? ['city'];
  const m = motifs[id % motifs.length];
  const pals = PALETTES[m];
  const [a, b, c] = pals[id % pals.length];
  const u = `cv${id}${Math.random().toString(36).slice(2, 6)}`;
  let s = '';

  if (m === 'city') {
    s += `<circle cx="318" cy="64" r="26" fill="${c}" opacity=".85"/>`;
    for (let i = 0; i < 11; i++) {
      const x = i * 38 - 6, h = 70 + ((i * 53) % 110), y = 250 - h;
      s += `<rect x="${x}" y="${y}" width="34" height="${h + 60}" fill="#0b0f1c" opacity="${0.55 + (i % 3) * 0.12}"/>`;
      for (let j = 0; j < h / 18 - 1; j++) if ((i + j) % 3) s += `<rect x="${x + 6 + (j % 2) * 14}" y="${y + 10 + j * 18}" width="8" height="8" fill="${c}" opacity=".55"/>`;
    }
  } else if (m === 'palace') {
    s += `<circle cx="200" cy="90" r="60" fill="${c}" opacity=".25"/><path d="M30 172Q200 118 370 172L346 178V270H54V178Z" fill="#1c0608" opacity=".8"/><path d="M90 140Q200 104 310 140L292 146V178H108V146Z" fill="#1c0608" opacity=".9"/>`;
    for (const x of [70, 330, 150, 250]) s += `<line x1="${x}" y1="120" x2="${x}" y2="150" stroke="#1c0608" stroke-width="2"/><ellipse cx="${x}" cy="164" rx="13" ry="16" fill="#e8322b"/><ellipse cx="${x}" cy="164" rx="22" ry="24" fill="${c}" opacity=".25"/>`;
  } else if (m === 'home') {
    s += `<circle cx="70" cy="60" r="18" fill="${c}" opacity=".7"/><path d="M60 300V170L200 90L340 170V300Z" fill="#141a2e" opacity=".85"/><rect x="150" y="170" width="100" height="70" rx="4" fill="${c}"/><rect x="150" y="170" width="100" height="70" rx="4" fill="${b}" opacity=".35"/><path d="M200 170V240M150 205H250" stroke="#141a2e" stroke-width="4"/><ellipse cx="200" cy="205" rx="120" ry="70" fill="${c}" opacity=".12"/>`;
  } else if (m === 'peaks') {
    s += `<circle cx="270" cy="95" r="58" fill="${c}" opacity=".9"/><path d="M-10 230L90 120L170 210L260 100L410 240V300H-10Z" fill="${b}" opacity=".45"/><path d="M-10 260L70 190L150 250L240 170L410 270V300H-10Z" fill="#0d1630" opacity=".8"/>`;
  } else if (m === 'rain') {
    s += `<rect x="300" y="60" width="6" height="240" fill="#05080a"/><path d="M303 64h-40" stroke="#05080a" stroke-width="5"/><ellipse cx="262" cy="74" rx="60" ry="46" fill="${c}" opacity=".3"/><circle cx="262" cy="72" r="7" fill="${c}"/>`;
    for (let i = 0; i < 46; i++) {
      const x = ((i * 47) % 420) - 10, y = (i * 31) % 260;
      s += `<line x1="${x}" y1="${y}" x2="${x - 8}" y2="${y + 22}" stroke="#fff" stroke-opacity=".22" stroke-width="1.4"/>`;
    }
  } else if (m === 'blossom') {
    s += `<circle cx="300" cy="80" r="40" fill="${c}" opacity=".5"/><path d="M-10 30C80 50 120 90 170 70S260 20 300 40" stroke="#1b1014" stroke-width="7" fill="none" opacity=".8"/><path d="M120 80C140 110 130 130 160 150" stroke="#1b1014" stroke-width="4" fill="none" opacity=".8"/>`;
    for (let i = 0; i < 34; i++) s += `<circle cx="${(i * 61) % 320}" cy="${20 + ((i * 37) % 150)}" r="${3 + (i % 4)}" fill="${i % 3 ? b : c}" opacity=".85"/>`;
  } else {
    s += `<path d="M60 0L10 300H160Z" fill="${c}" opacity=".18"/><path d="M340 0L240 300H390Z" fill="${c}" opacity=".18"/>`;
    for (let i = 0; i < 40; i++) {
      const x = (i * 71) % 400, y = (i * 43) % 220;
      s += `<rect x="${x}" y="${y}" width="6" height="10" transform="rotate(${i * 29} ${x} ${y})" fill="${[c, b, '#fff'][i % 3]}" opacity=".8"/>`;
    }
  }

  const fig = (x: number, h: number, w: number, hair: boolean) =>
    `<g fill="#120a0e"><ellipse cx="${x}" cy="${300 - h - 18}" rx="${w * 0.36}" ry="${w * 0.42}"/>${hair ? `<path d="M${x - w * 0.4} ${300 - h - 20}Q${x} ${300 - h - 60} ${x + w * 0.4} ${300 - h - 20}L${x + w * 0.48} ${300 - h + 40}H${x - w * 0.48}Z"/>` : ''}<path d="M${x - w} 300C${x - w} ${300 - h + 50} ${x - w * 0.6} ${300 - h + 12} ${x} ${300 - h + 10}S${x + w} ${300 - h + 50} ${x + w} 300Z"/></g>`;
  const figs = id % 3 === 0 ? fig(200, 140, 44, id % 2 === 1) : fig(158, 150, 44, false) + fig(238, 128, 36, true);

  return `<svg viewBox="0 0 400 300" preserveAspectRatio="xMidYMid slice" aria-hidden="true"><defs><linearGradient id="${u}" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${a}"/><stop offset="1" stop-color="${b}"/></linearGradient><linearGradient id="${u}r" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="${c}" stop-opacity=".35"/><stop offset=".5" stop-color="${c}" stop-opacity="0"/></linearGradient></defs><rect width="400" height="300" fill="url(#${u})"/>${s}${figs}<rect width="400" height="300" fill="url(#${u}r)"/></svg>`;
}
