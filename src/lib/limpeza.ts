// Motor de limpeza: lê o arquivo bloco a bloco, relata o que achou e devolve uma cópia sem metadados.
// Não recomprime: os dados da imagem ou do vídeo são copiados byte a byte.
export type Grupo = "ia" | "local" | "aparelho" | "data" | "autor" | "outro";
export type Achado = { grupo: Grupo; nome: string; valor: string };
export type Bytes = Uint8Array<ArrayBuffer>;
export type Resultado = {
  rotulo: string;
  ext: string;
  mime: string;
  achados: Achado[];
  mantidos: string[];
  limpo: Bytes;
  /** Metadados encontrados ao reler a cópia. O esperado é 0. */
  sobrou: number;
};
export class ErroFormato extends Error {
  constructor(readonly tipo: string) {
    super("formato");
  }
}
type Parcial = { achados: Achado[]; mantidos: string[]; partes: Uint8Array[] };
type Lista = ReturnType<typeof lista>;
type Valor = Uint8Array | number[];
type Tags = Record<number, Valor>;

const view = (u: Uint8Array) => new DataView(u.buffer, u.byteOffset, u.byteLength);
const latin = (u: Uint8Array) => { let s = ''; for (let i = 0; i < u.length; i += 8192) s += String.fromCharCode(...u.subarray(i, i + 8192)); return s; };
const utf = (u: Uint8Array) => new TextDecoder().decode(u);
const bytes = (s: string): Bytes => Uint8Array.from(s, c => c.charCodeAt(0));
const junta = (partes: Uint8Array[]): Bytes => {
  const out = new Uint8Array(partes.reduce((n, p) => n + p.length, 0));
  let o = 0; for (const p of partes) { out.set(p, o); o += p.length; }
  return out;
};
const curto = (s: string) => { s = s.replace(/[\u0000-\u001f\u007f]+/g, ' ').replace(/\s+/g, ' ').trim(); return s.length > 120 ? s.slice(0, 117) + '…' : s; };

const TABELA = Array.from({ length: 256 }, (_, n) => { for (let k = 0; k < 8; k++) n = n & 1 ? 0xedb88320 ^ (n >>> 1) : n >>> 1; return n >>> 0; });
const crc32 = (u: Uint8Array) => { let c = 0xffffffff; for (let i = 0; i < u.length; i++) c = TABELA[(c ^ u[i]) & 255] ^ (c >>> 8); return (c ^ 0xffffffff) >>> 0; };

const GERADORES = /\b(OpenAI|ChatGPT|DALL[·\- ]?E|GPT-4o|Sora|Adobe Firefly|Firefly|Gemini|Google|Imagen|Veo|Midjourney|Microsoft|Bing|Leonardo\.?Ai|Stable Diffusion|Stability|ComfyUI|NovelAI|InvokeAI|Automatic1111|FLUX|Runway|Kling|Pika|Grok|xAI|Meta AI|Ideogram|Canva|Photoshop)\b/i;
const SO_IA = /\b(OpenAI|ChatGPT|DALL[·\- ]?E|GPT-4o|Sora|Firefly|Gemini|Imagen|Veo|Midjourney|Leonardo\.?Ai|Stable Diffusion|Stability|ComfyUI|NovelAI|InvokeAI|Automatic1111|FLUX|Runway|Kling|Pika|Grok|Meta AI|Ideogram|Google AI|gerad\w* (por|com|de)[\w ]* IA|gerador\w*[\w ]* IA|AI[- ]generated)\b/i;
const PROMPT = /(Steps: \d+|Sampler:|CFG scale|Negative prompt|"class_type"|^prompt\b)/i;

// Lista de achados, sem repetir
const lista = () => {
  const itens: Achado[] = [], visto = new Set<string>();
  return { itens, add(grupo: Grupo, nome: string, valor: string) {
    valor = curto(valor); const k = nome + '|' + valor;
    if (!visto.has(k)) { visto.add(k); itens.push({ grupo, nome, valor }); }
  } };
};

// ---------- Exif (TIFF) ----------
const TAM: Record<number, number> = { 1: 1, 2: 1, 3: 2, 4: 4, 5: 8, 7: 1, 9: 4, 10: 8 };
function lerTiff(u: Uint8Array) {
  const d = view(u), le = u[0] === 0x49;
  const r: { ifd0: Tags; exif: Tags; gps: Tags } = { ifd0: {}, exif: {}, gps: {} };
  const ifd = (o: number, alvo: Tags) => {
    if (o < 8 || o + 2 > u.length) return;
    const n = d.getUint16(o, le);
    for (let i = 0; i < n; i++) {
      const p = o + 2 + i * 12; if (p + 12 > u.length) return;
      const tag = d.getUint16(p, le), tipo = d.getUint16(p + 2, le), q = d.getUint32(p + 4, le);
      const tam = (TAM[tipo] || 0) * q; if (!tam) continue;
      const v = tam <= 4 ? p + 8 : d.getUint32(p + 8, le);
      if (v + tam > u.length) continue;
      if (tipo === 2 || tipo === 7 || tipo === 1) alvo[tag] = u.subarray(v, v + tam);
      else alvo[tag] = Array.from({ length: Math.min(q, 16) }, (_, k) =>
        tipo === 3 ? d.getUint16(v + k * 2, le) : tipo === 4 ? d.getUint32(v + k * 4, le) : tipo === 9 ? d.getInt32(v + k * 4, le)
        : tipo === 5 ? d.getUint32(v + k * 8, le) / d.getUint32(v + k * 8 + 4, le) : d.getInt32(v + k * 8, le) / d.getInt32(v + k * 8 + 4, le));
    }
  };
  try {
    ifd(d.getUint32(4, le), r.ifd0);
    const pe = r.ifd0[0x8769], pg = r.ifd0[0x8825];
    if (Array.isArray(pe)) ifd(pe[0], r.exif);
    if (Array.isArray(pg)) ifd(pg[0], r.gps);
  } catch { /* Exif corrompido: o bloco sai do mesmo jeito */ }
  return r;
}
function acharExif(u: Uint8Array, L: Lista) {
  const { ifd0, exif, gps } = lerTiff(u);
  const t = (v?: Valor) => v instanceof Uint8Array ? curto(utf(v)) : '';
  let algo = 0; const add = (...a: [Grupo, string, string]) => { algo++; L.add(...a); };
  const camera = [t(ifd0[0x10f]), t(ifd0[0x110])].filter(Boolean).join(' ');
  if (camera) add('aparelho', 'Aparelho', camera);
  if (t(exif[0xa434])) add('aparelho', 'Lente', t(exif[0xa434]));
  if (t(exif[0xa431])) add('aparelho', 'Número de série', t(exif[0xa431]));
  const soft = t(ifd0[0x131]); if (soft) add(SO_IA.test(soft) ? 'ia' : 'aparelho', 'Programa', soft);
  const data = t(exif[0x9003]) || t(ifd0[0x132]); if (data) add('data', 'Data e hora', data.replace(/^(\d{4}):(\d\d):(\d\d)/, '$3/$2/$1'));
  if (t(ifd0[0x13b])) add('autor', 'Autor', t(ifd0[0x13b]));
  if (t(ifd0[0x8298])) add('autor', 'Direitos autorais', t(ifd0[0x8298]));
  for (const raw of [ifd0[0x10e], exif[0x9286]]) {
    if (!(raw instanceof Uint8Array)) continue;
    const s = curto(latin(raw).replace(/^(UNICODE|ASCII)\0+/, '').replace(/\0/g, ''));
    if (s) { if (PROMPT.test(s) || SO_IA.test(s)) add('ia', 'Prompt de geração', s); else add('outro', 'Descrição', s); }
  }
  const lat = gps[2], lon = gps[4];
  if (Array.isArray(lat) && Array.isArray(lon)) {
    const g = (a: number[], ref?: Valor) => (a[0] + (a[1] || 0) / 60 + (a[2] || 0) / 3600) * (/[SW]/.test(t(ref)) ? -1 : 1);
    const la = g(lat, gps[1]), lo = g(lon, gps[3]);
    if (isFinite(la) && isFinite(lo)) add('local', 'Localização', la.toFixed(5) + ', ' + lo.toFixed(5));
  }
  const rot = ifd0[0x112], o = Array.isArray(rot) ? rot[0] : 1;
  const so = Object.keys(ifd0).length === 1 && ifd0[0x112];           // só orientação: foi escrito por nós
  if (!algo && !so) L.add('outro', 'Exif', 'dados técnicos da foto');
  return { orientacao: o >= 2 && o <= 8 ? o : 1, so: !!so };
}
// Exif mínimo que guarda só a rotação, para a foto não virar de lado
const tiffOrientacao = (o: number) => new Uint8Array([0x49, 0x49, 42, 0, 8, 0, 0, 0, 1, 0, 0x12, 1, 3, 0, 1, 0, 0, 0, o, 0, 0, 0, 0, 0, 0, 0]);

// ---------- XMP, IPTC, C2PA ----------
function acharXmp(s: string, L: Lista) {
  let algo = 0; const add = (...a: [Grupo, string, string]) => { algo++; L.add(...a); };
  const tipo = /DigitalSourceType[^>]*?digitalsourcetype\/(\w+)/i.exec(s) || /digitalsourcetype\/(\w+)/i.exec(s);
  if (tipo) add(/algorithmic|synthetic/i.test(tipo[1]) ? 'ia' : 'outro', 'Etiqueta IPTC de origem', tipo[1]);
  const campo = (n: string): string | undefined => (new RegExp(n + '="([^"]+)"').exec(s) || new RegExp('<' + n + '[^>]*>(?:\\s*<rdf:\\w+[^>]*>)*\\s*([^<]+)').exec(s) || [])[1]?.trim();
  const cr = campo('xmp:CreatorTool'); if (cr) add(SO_IA.test(cr) ? 'ia' : 'aparelho', 'Programa', cr);
  const cred = campo('photoshop:Credit'); if (cred) add(SO_IA.test(cred) ? 'ia' : 'autor', 'Crédito', cred);
  const autor = campo('dc:creator'); if (autor) add('autor', 'Autor', autor);
  if (/dcterms:provenance/.test(s)) add('ia', 'Link de procedência', campo('dcterms:provenance') || 'C2PA');
  if (/stEvt:action/.test(s)) add('outro', 'Histórico de edição', (s.match(/stEvt:action/g) || []).length + ' etapas');
  if (!algo) L.add('outro', 'XMP', 'dados de edição');
}
function acharIptc(u: Uint8Array, L: Lista) {
  const nomes: Record<number, [Grupo, string]> = { 80: ['autor', 'Autor'], 110: ['autor', 'Crédito'], 116: ['autor', 'Direitos autorais'], 120: ['outro', 'Legenda'], 90: ['local', 'Cidade'], 101: ['local', 'País'] };
  let algo = 0;
  for (let i = 0; i + 5 < u.length; i++) if (u[i] === 0x1c && u[i + 1] === 2 && nomes[u[i + 2]]) {
    const n = u[i + 3] << 8 | u[i + 4]; if (i + 5 + n > u.length || !n) continue;
    const [g, nome] = nomes[u[i + 2]], v = utf(u.subarray(i + 5, i + 5 + n));
    L.add(SO_IA.test(v) ? 'ia' : g, nome, v); algo++; i += 4 + n;
  }
  if (!algo) L.add('outro', 'IPTC / Photoshop', 'recursos de edição');
}
function acharC2pa(u: Uint8Array, L: Lista) {
  const s = latin(u), i = s.search(/claim_generator/), alvo = i < 0 ? s : s.slice(i, i + 400);
  const g = GERADORES.exec(alvo) || GERADORES.exec(s);
  L.add('ia', 'Credencial C2PA', g ? 'assinada por ' + g[1] : 'assinatura de procedência');
  const t = /digitalsourcetype\/(\w+)/i.exec(s);
  if (t && /algorithmic|synthetic/i.test(t[1])) L.add('ia', 'Etiqueta IPTC de origem', t[1]);
}
function acharTexto(k: string, v: string, L: Lista) {
  if (/^XML:com\.adobe\.xmp$/i.test(k)) return acharXmp(v, L);
  if (/^(parameters|prompt|workflow|invokeai_metadata|sd-metadata|dream|generation_data)$/i.test(k) || PROMPT.test(v)) L.add('ia', 'Prompt de geração', v || k);
  else if (SO_IA.test(v)) L.add('ia', k, v);
  else if (/software/i.test(k)) L.add('aparelho', 'Programa', v);
  else if (/author|artist|copyright/i.test(k)) L.add('autor', 'Autor', v);
  else if (/date|time|creation/i.test(k)) L.add('data', 'Data e hora', v);
  else L.add('outro', k || 'Texto', v);
}

// ---------- JPEG ----------
function jpeg(u: Uint8Array): Parcial {
  const L = lista(), mantidos = new Set<string>(), c2pa: Uint8Array[] = [], xmp: string[] = [];
  let orient = 1, i = 2, fim = false;
  const segs: Uint8Array[] = [];
  while (i < u.length && !fim) {
    if (u[i] !== 0xff) throw Error('corrompido');
    while (u[i + 1] === 0xff) i++;
    const m = u[i + 1];
    if (m === 0xd9) { segs.push(u.subarray(i, i + 2)); i += 2; fim = true; break; }
    if (m === 0x01 || (m >= 0xd0 && m <= 0xd7)) { i += 2; continue; }
    if (i + 4 > u.length) break;
    const n = u[i + 2] << 8 | u[i + 3], seg = u.subarray(i, i + 2 + n), corpo = seg.subarray(4), id = latin(corpo.subarray(0, 40));
    i += 2 + n;
    if (m === 0xda) {                                 // dados comprimidos: copia até o próximo marcador real
      let j = i; while (j < u.length - 1 && !(u[j] === 0xff && u[j + 1] !== 0 && u[j + 1] !== 0xff && !(u[j + 1] >= 0xd0 && u[j + 1] <= 0xd7))) j++;
      if (j >= u.length - 1) j = u.length;
      segs.push(seg, u.subarray(i, j)); i = j; continue;
    }
    if ((m < 0xe0 || m > 0xef) && m !== 0xfe) { segs.push(seg); continue; }
    if (m === 0xe0 && id.startsWith('JFIF')) { segs.push(seg); continue; }
    if (m === 0xee && id.startsWith('Adobe')) { segs.push(seg); continue; }
    if (m === 0xe2 && id.startsWith('ICC_PROFILE')) { segs.push(seg); mantidos.add('perfil de cor'); continue; }
    if (m === 0xe1 && id.startsWith('Exif')) { const r = acharExif(corpo.subarray(6), L); if (r.orientacao > 1) orient = r.orientacao; if (r.so) continue; }
    else if (m === 0xe1 && /^http:\/\/ns\.adobe\.com\/(xap|xmp)/.test(id)) xmp.push(utf(corpo.subarray(id.indexOf('\0') + 1)));
    else if (m === 0xeb) c2pa.push(corpo);
    else if (m === 0xed) acharIptc(corpo, L);
    else if (m === 0xfe) acharTexto('Comentário', utf(corpo), L);
    else if (m === 0xe2 && id.startsWith('MPF')) L.add('outro', 'Imagens embutidas', 'índice MPF');
    else L.add('outro', 'Bloco APP' + (m - 0xe0), id.replace(/[^\x20-\x7e][\s\S]*$/, '') || 'dados do fabricante');
  }
  if (xmp.length) acharXmp(xmp.join(''), L);
  if (c2pa.length) { const c = junta(c2pa); if (/jumb|c2pa/.test(latin(c.subarray(0, 4096)))) acharC2pa(c, L); else L.add('outro', 'Bloco APP11', 'dados extras'); }
  if (fim && i < u.length && u.subarray(i).some(b => b)) L.add('outro', 'Dados após a imagem', (u.length - i) + ' bytes escondidos no fim');
  const out = [u.subarray(0, 2)];
  if (segs[0]?.[1] === 0xe0) out.push(...segs.splice(0, 1));
  if (orient > 1) { const t = tiffOrientacao(orient); out.push(new Uint8Array([0xff, 0xe1, 0, t.length + 8, 0x45, 0x78, 0x69, 0x66, 0, 0]), t); mantidos.add('rotação da foto'); }
  return { achados: L.itens, mantidos: [...mantidos], partes: out.concat(segs) };
}

// ---------- PNG ----------
const PNG_FICA = new Set('IHDR PLTE IDAT IEND tRNS gAMA cHRM sRGB iCCP sBIT bKGD pHYs hIST sPLT acTL fcTL fdAT cICP mDCV cLLI'.split(' '));
function png(u: Uint8Array): Parcial {
  const L = lista(), d = view(u), out = [u.subarray(0, 8)], mantidos = new Set<string>(); let i = 8, orient = 1, fim = false;
  while (i + 12 <= u.length && !fim) {
    const n = d.getUint32(i), t = latin(u.subarray(i + 4, i + 8)), corpo = u.subarray(i + 8, i + 8 + n), bloco = u.subarray(i, i + 12 + n);
    i += 12 + n;
    if (PNG_FICA.has(t)) { out.push(bloco); if (t === 'iCCP') mantidos.add('perfil de cor'); fim = t === 'IEND'; continue; }
    if (t === 'eXIf') { const r = acharExif(corpo, L); if (r.orientacao > 1) orient = r.orientacao; }
    else if (t === 'caBX') acharC2pa(corpo, L);
    else if (t === 'tIME') L.add('data', 'Data e hora', [corpo[3], corpo[2]].map(x => String(x).padStart(2, '0')).join('/') + '/' + (corpo[0] << 8 | corpo[1]));
    else if (t === 'tEXt' || t === 'zTXt' || t === 'iTXt') {
      const z = corpo.indexOf(0), k = latin(corpo.subarray(0, z)); let v = '';
      if (t === 'tEXt') v = latin(corpo.subarray(z + 1));
      else if (t === 'zTXt' || corpo[z + 1]) v = 'texto comprimido';
      else { const a = corpo.indexOf(0, z + 3), b = corpo.indexOf(0, a + 1); v = utf(corpo.subarray(b + 1)); }
      acharTexto(k, v, L);
    } else L.add('outro', 'Bloco ' + t, n + ' bytes');
  }
  if (!fim) throw Error('corrompido');
  if (i < u.length) L.add('outro', 'Dados após a imagem', (u.length - i) + ' bytes escondidos no fim');
  if (orient > 1) {
    const c = junta([bytes('eXIf'), tiffOrientacao(orient)]), b = new Uint8Array(c.length + 8), v = view(b);
    v.setUint32(0, c.length - 4); b.set(c, 4); v.setUint32(c.length + 4, crc32(c));
    out.splice(2, 0, b); mantidos.add('rotação da foto');
  }
  return { achados: L.itens, mantidos: [...mantidos], partes: out };
}

// ---------- WebP ----------
function webp(u: Uint8Array): Parcial {
  const L = lista(), d = view(u), out: Uint8Array[] = [], mantidos = new Set<string>(); let i = 12, orient = 1, vp8x: Uint8Array | null = null;
  const fim = Math.min(u.length, 8 + d.getUint32(4, true));
  while (i + 8 <= fim) {
    const t = latin(u.subarray(i, i + 4)), n = d.getUint32(i + 4, true), corpo = u.subarray(i + 8, i + 8 + n), prox = i + 8 + n + (n & 1);
    if (t === 'VP8X') out.push(vp8x = u.slice(i, prox));
    else if (['VP8 ', 'VP8L', 'ALPH', 'ANIM', 'ANMF', 'ICCP'].includes(t)) { out.push(u.subarray(i, prox)); if (t === 'ICCP') mantidos.add('perfil de cor'); }
    else if (t === 'EXIF') { const e = latin(corpo.subarray(0, 4)) === 'Exif' ? corpo.subarray(6) : corpo, r = acharExif(e, L); if (r.orientacao > 1) orient = r.orientacao; }
    else if (t === 'XMP ') acharXmp(utf(corpo), L);
    else if (t === 'C2PA') acharC2pa(corpo, L);
    else L.add('outro', 'Bloco ' + t.trim(), n + ' bytes');
    i = prox;
  }
  if (u.length > fim + 1) L.add('outro', 'Dados após a imagem', (u.length - fim) + ' bytes escondidos no fim');
  if (vp8x) {
    vp8x[8] &= ~0x0c;
    if (orient > 1) { const t = tiffOrientacao(orient), h = new Uint8Array(8); h.set(bytes('EXIF')); view(h).setUint32(4, t.length, true); out.push(h, t); vp8x[8] |= 8; mantidos.add('rotação da foto'); }
  }
  const cab = u.slice(0, 12); view(cab).setUint32(4, 4 + out.reduce((n, p) => n + p.length, 0), true);
  return { achados: L.itens, mantidos: [...mantidos], partes: [cab, ...out] };
}

// ---------- GIF ----------
function gif(u: Uint8Array): Parcial {
  const L = lista(), out: Uint8Array[] = []; let i = 13 + (u[10] & 128 ? 3 << (u[10] & 7) + 1 : 0);
  out.push(u.subarray(0, i));
  const pula = (p: number) => { while (u[p]) p += u[p] + 1; return p + 1; };
  while (i < u.length) {
    const a = i;
    if (u[i] === 0x3b) { out.push(u.subarray(i, i + 1)); i++; break; }
    if (u[i] === 0x2c) { i += 10 + (u[i + 9] & 128 ? 3 << (u[i + 9] & 7) + 1 : 0); i = pula(i + 1); out.push(u.subarray(a, i)); continue; }
    if (u[i] !== 0x21) throw Error('corrompido');
    const tipo = u[i + 1], id = tipo === 0xff ? latin(u.subarray(i + 3, i + 14)) : ''; i = pula(i + 2);
    const corpo = u.subarray(a, i);
    if (tipo === 0xfe) acharTexto('Comentário', latin(corpo.subarray(3, -1)), L);
    else if (tipo === 0xff && !/^(NETSCAPE2\.0|ANIMEXTS1\.0)/.test(id)) { if (/^XMP/.test(id)) acharXmp(utf(corpo.subarray(14)), L); else if (/^C2PA/.test(id)) acharC2pa(corpo, L); else L.add('outro', 'Bloco ' + id, corpo.length + ' bytes'); }
    else out.push(corpo);
  }
  if (i < u.length) L.add('outro', 'Dados após a imagem', (u.length - i) + ' bytes escondidos no fim');
  return { achados: L.itens, mantidos: [], partes: out };
}

// ---------- MP4 ----------
// Os blocos de metadados viram espaço livre ("free") preenchido com zeros. O tamanho não muda,
// então os índices que apontam para áudio e vídeo continuam certos.
type Caixa = { t: string; a: number; h: number; b: number };
function mp4(orig: Uint8Array): Parcial {
  const u = orig.slice(), d = view(u), L = lista();
  const caixas = (a: number, b: number) => {
    const r: Caixa[] = [];
    while (a + 8 <= b) {
      let n = d.getUint32(a), h = 8;
      if (n === 1) { n = d.getUint32(a + 8) * 4294967296 + d.getUint32(a + 12); h = 16; } else if (n === 0) n = b - a;
      if (n < h || a + n > b) break;
      r.push({ t: latin(u.subarray(a + 4, a + 8)), a, h, b: a + n }); a += n;
    }
    return r;
  };
  const ACHO: Record<string, [Grupo, string]> = { too: ['aparelho', 'Programa'], swr: ['aparelho', 'Programa'], xyz: ['local', 'Localização'], day: ['data', 'Data e hora'], ART: ['autor', 'Autor'], cpy: ['autor', 'Direitos autorais'], nam: ['outro', 'Título'], cmt: ['outro', 'Comentário'], des: ['outro', 'Descrição'], mak: ['aparelho', 'Fabricante'], mod: ['aparelho', 'Aparelho'], title: ['outro', 'Título'], comment: ['outro', 'Comentário'], encoder: ['aparelho', 'Programa'], artist: ['autor', 'Autor'] };
  const nota = (k: string, v: string) => {
    if (!v.trim()) return;
    const chave = k.replace(/^\u00a9/, ''), [g, nome]: [Grupo, string] = ACHO[chave] || (/location/i.test(k) ? ['local', 'Localização'] : /make|model/i.test(k) ? ['aparelho', 'Aparelho'] : /date|creation/i.test(k) ? ['data', 'Data e hora'] : ['outro', curto(k)]);
    if (SO_IA.test(v) || PROMPT.test(v) || /^(prompt|workflow)$/i.test(k)) L.add('ia', PROMPT.test(v) || /prompt|workflow/i.test(k) ? 'Prompt de geração' : nome, v);
    else L.add(g, nome, v);
  };
  const lerMeta = (a: number, b: number) => {
    const chaves: string[] = [];
    for (const c of caixas(a, b)) {
      const p = c.a + c.h;
      if (c.t === 'meta') lerMeta(latin(u.subarray(p + 4, p + 8)) === 'hdlr' ? p : p + 4, c.b);
      else if (c.t === 'keys') { let q = p + 8; while (q + 8 <= c.b) { const n = d.getUint32(q); if (n < 8) break; chaves.push(utf(u.subarray(q + 8, q + n))); q += n; } }
      else if (c.t === 'ilst') for (const it of caixas(p, c.b)) for (const dt of caixas(it.a + 8, it.b)) {
        if (dt.t !== 'data') continue;
        const k = chaves[d.getUint32(it.a + 4) - 1] || it.t, tipo = d.getUint32(dt.a + 8);
        if (tipo === 1) nota(k, utf(u.subarray(dt.a + 16, dt.b))); else if (tipo === 13 || tipo === 14) L.add('outro', 'Capa embutida', (dt.b - dt.a) + ' bytes');
      }
      else if (c.t[0] === '\u00a9') nota(c.t, utf(u.subarray(p + 4, c.b)));
      else if (c.t === 'XMP_') acharXmp(utf(u.subarray(p, c.b)), L);
    }
  };
  const apaga = (c: Caixa) => { u.set(bytes('free'), c.a + 4); u.fill(0, c.a + c.h, c.b); };
  const anda = (a: number, b: number) => {
    for (const c of caixas(a, b)) {
      const p = c.a + c.h;
      if (c.t === 'uuid') {
        const id = Array.from(u.subarray(p, p + 16), x => x.toString(16).padStart(2, '0')).join('');
        if (id === 'd8fec3d61b0e483c92975828877ec481') acharC2pa(u.subarray(p + 16, c.b), L);
        else if (id === 'be7acfcb97a942e89c71999491e3afac') acharXmp(utf(u.subarray(p + 16, c.b)), L);
        else L.add('outro', 'Bloco extra', (c.b - c.a) + ' bytes');
        apaga(c);
      } else if (c.t === 'udta' || c.t === 'meta') {
        const n = L.itens.length; lerMeta(c.t === 'meta' ? c.a : p, c.b);
        if (L.itens.length === n && u.subarray(p, c.b).some(x => x)) L.add('outro', 'Dados do usuário', (c.b - c.a) + ' bytes');
        apaga(c);
      } else if (c.t === 'free' || c.t === 'skip') u.fill(0, p, c.b);
      else if (c.t === 'mvhd' || c.t === 'tkhd' || c.t === 'mdhd') {
        const v1 = u[p] === 1, campo = u.subarray(p + 4, p + (v1 ? 20 : 12));
        const s = v1 ? d.getUint32(p + 8) : d.getUint32(p + 4);
        if (campo.some(x => x)) { if (!v1 && s > 2082844800) L.add('data', 'Data e hora', new Date((s - 2082844800) * 1000).toLocaleString('pt-BR')); else L.add('data', 'Data e hora', 'horário de gravação'); campo.fill(0); }
      } else if (c.t === 'moov' || c.t === 'trak' || c.t === 'mdia') anda(p, c.b);
    }
  };
  const topo = caixas(0, u.length);
  if (!topo.some(c => c.t === 'moov')) throw Error('corrompido');
  anda(0, u.length);
  return { achados: L.itens, mantidos: [], partes: [u] };
}

const TIPOS: Record<string, { rotulo: string; ext: string; mime: string; f: (u: Uint8Array) => Parcial }> = {
  jpeg: { rotulo: 'JPG', ext: 'jpg', mime: 'image/jpeg', f: jpeg }, png: { rotulo: 'PNG', ext: 'png', mime: 'image/png', f: png },
  webp: { rotulo: 'WebP', ext: 'webp', mime: 'image/webp', f: webp }, gif: { rotulo: 'GIF', ext: 'gif', mime: 'image/gif', f: gif },
  mp4: { rotulo: 'MP4', ext: 'mp4', mime: 'video/mp4', f: mp4 },
};
// O tipo vem do conteúdo, não da extensão
function tipoDe(u: Uint8Array) {
  const s = latin(u.subarray(0, 12));
  if (u[0] === 0xff && u[1] === 0xd8) return 'jpeg';
  if (s.startsWith('\x89PNG')) return 'png';
  if (s.startsWith('RIFF') && s.slice(8) === 'WEBP') return 'webp';
  if (s.startsWith('GIF8')) return 'gif';
  if (s.slice(4, 8) === 'ftyp') return /^(heic|heix|mif1|msf1|heim|heis|hevc)/.test(s.slice(8)) ? 'heic' : /^avi/.test(s.slice(8)) ? 'avif' : /^qt/.test(s.slice(8)) ? 'mov' : 'mp4';
  return '';
}
export function limpar(u: Uint8Array): Resultado {
  const tipo = tipoDe(u), T = TIPOS[tipo];
  if (!T) throw new ErroFormato(tipo);
  const r = T.f(u), limpo = junta(r.partes);
  // Confere o resultado: lê a cópia de novo e conta o que sobrou
  return { rotulo: T.rotulo, ext: T.ext, mime: T.mime, achados: r.achados, mantidos: r.mantidos, limpo, sobrou: T.f(limpo).achados.length };
}

// ---------- Zip sem compressão, para baixar vários de uma vez ----------
export function zip(arquivos: { nome: string; dados: Uint8Array }[]) {
  const partes: Uint8Array[] = [], indice: Uint8Array[] = []; let o = 0;
  for (const { nome, dados } of arquivos) {
    const n = new TextEncoder().encode(nome), c = crc32(dados), cab = (sig: number, extra = false) => {
      const h = new Uint8Array(extra ? 46 : 30), v = view(h); let p = 4; v.setUint32(0, sig, true);
      if (extra) { v.setUint16(4, 20, true); p = 6; }
      v.setUint16(p, 20, true); v.setUint16(p + 2, 0x800, true); v.setUint16(p + 8, 0x21, true);
      v.setUint32(p + 10, c, true); v.setUint32(p + 14, dados.length, true); v.setUint32(p + 18, dados.length, true); v.setUint16(p + 22, n.length, true);
      if (extra) v.setUint32(42, o, true);
      return h;
    };
    partes.push(cab(0x04034b50), n, dados); indice.push(cab(0x02014b50, true), n); o += 30 + n.length + dados.length;
  }
  const f = new Uint8Array(22), v = view(f), t = indice.reduce((a, p) => a + p.length, 0);
  v.setUint32(0, 0x06054b50, true); v.setUint16(8, arquivos.length, true); v.setUint16(10, arquivos.length, true); v.setUint32(12, t, true); v.setUint32(16, o, true);
  return junta([...partes, ...indice, f]);
}

// ---------- Arquivo de exemplo: grava metadados fictícios em um JPG ----------
type Entrada = { tag: number; tipo: number; q: number; dados: Bytes };
export function exemplo(jpg: Uint8Array) {
  const seg = (m: number, ...p: Uint8Array[]) => { const c = junta(p), h = new Uint8Array([0xff, m, (c.length + 2) >> 8, (c.length + 2) & 255]); return junta([h, c]); };
  const asc = (tag: number, s: string): Entrada => ({ tag, tipo: 2, q: s.length + 1, dados: bytes(s + '\0') });
  const rac = (tag: number, a: number[]): Entrada => { const b = new Uint8Array(24), v = view(b); a.forEach((x, i) => { v.setUint32(i * 8, Math.round(x * 100), true); v.setUint32(i * 8 + 4, 100, true); }); return { tag, tipo: 5, q: 3, dados: b }; };
  const ifd = (ent: Entrada[], base: number) => {
    const cab = new Uint8Array(2 + ent.length * 12 + 4), v = view(cab), ex: Uint8Array[] = []; let o = base + cab.length; v.setUint16(0, ent.length, true);
    ent.forEach((e, i) => { const p = 2 + i * 12; v.setUint16(p, e.tag, true); v.setUint16(p + 2, e.tipo, true); v.setUint32(p + 4, e.q, true); if (e.dados.length <= 4) cab.set(e.dados, p + 8); else { v.setUint32(p + 8, o, true); ex.push(e.dados); o += e.dados.length; } });
    return junta([cab, ...ex]);
  };
  const ptr = { tag: 0x8825, tipo: 4, q: 1, dados: new Uint8Array(4) };
  const ent = [asc(0x10e, 'prompt: duna azul ao entardecer, sol coral, esfera cromada'), asc(0x10f, 'Celular'), asc(0x110, 'Modelo X'), asc(0x131, 'Gerador de imagens IA'), asc(0x132, '2026:12:20 18:42:07'), ptr];
  const tam = ifd(ent, 8).length; view(ptr.dados).setUint32(0, 8 + tam, true);
  const gps = ifd([asc(1, 'S'), rac(2, [23, 33, 1.8]), asc(3, 'W'), rac(4, [46, 38, 1.7])], 8 + tam);
  const exif = junta([bytes('II*\0\x08\0\0\0'), ifd(ent, 8), gps]);
  const xmp = '<x:xmpmeta xmlns:x="adobe:ns:meta/"><rdf:RDF xmlns:rdf="http://www.w3.org/1999/02/22-rdf-syntax-ns#"><rdf:Description xmlns:Iptc4xmpExt="http://iptc.org/std/Iptc4xmpExt/2008-02-29/" Iptc4xmpExt:DigitalSourceType="http://cv.iptc.org/newscodes/digitalsourcetype/trainedAlgorithmicMedia"/></rdf:RDF></x:xmpmeta>';
  const c2pa = bytes('JP\0\x01\0\0\0\x01\0\0\0\x60jumb\0\0\0\x20jumdc2pa\0\x11\0\x10\x80\0\0\xaa\0\x38\x9b\x71\x03c2pa\0claim_generator: exemplo');
  return junta([jpg.subarray(0, 2), seg(0xe1, bytes('Exif\0\0'), exif), seg(0xe1, bytes('http://ns.adobe.com/xap/1.0/\0' + xmp)), seg(0xeb, c2pa), jpg.subarray(2)]);
}
