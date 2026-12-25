const FORMAS = {
  ia: <><path d="M11 3l2 6 6 2-6 2-2 6-2-6-6-2 6-2zM19 15v5M16.500 17.500h5"/></>,
  local: <><path d="M12 21s7-6.200 7-11.500A7 7 0 0 0 5 9.500C5 14.800 12 21 12 21z"/><circle cx="12" cy="9.500" r="2.500"/></>,
  aparelho: <><path d="M3 8h4l2-3h6l2 3h4v11H3z"/><circle cx="12" cy="13" r="3.500"/></>,
  data: <><circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/></>,
  autor: <><circle cx="12" cy="8" r="4"/><path d="M4 21c1-5 4-7 8-7s7 2 8 7"/></>,
  outro: <><path d="M14 3H6v18h12V7zM14 3v4h4M9 12h6M9 16h6"/></>,
  certo: <><path d="M4 12.500l5 5L20 6.500"/></>,
  baixa: <><path d="M12 3v12M7 10.500l5 5 5-5M4 20h16"/></>,
  envia: <><path d="M12 15V3M7.500 7L12 3l4.500 4M5 12v8h14v-8"/></>,
  mais: <><path d="M12 5v14M5 12h14"/></>,
  fecha: <><path d="M6 6l12 12M18 6L6 18"/></>,
  seta: <><path d="M6 18L18 6M8 6h10v10"/></>,
  copia: <><path d="M9 9h11v11H9zM5 15H4V4h11v1"/></>,
  tranca: <><path d="M5 11h14v10H5zM8 11V7a4 4 0 0 1 8 0v4"/></>,
  video: <><path d="M3 6h12v12H3zM15 10.500l6-3v9l-6-3"/></>,
};

export type NomeIcone = keyof typeof FORMAS;

export function Icone({ nome }: { nome: NomeIcone }) {
  return (
    <svg className="i" viewBox="0 0 24 24" aria-hidden="true">
      {FORMAS[nome]}
    </svg>
  );
}
