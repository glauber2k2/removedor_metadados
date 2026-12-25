import type { Ref } from "react";

// Ilustração da tela inicial. Também vira o JPG do botão "Ver um exemplo".
export function Arte({ ref }: { ref?: Ref<SVGSVGElement> }) {
  return (
    <svg ref={ref} className="arte" xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1200 750" preserveAspectRatio="xMidYMid slice" role="img" aria-label="Ilustração: dunas azuis, sol coral e uma esfera cromada">
      <defs>
        <linearGradient id="a1" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#1b2f9e"/><stop offset=".45" stopColor="#8f7fd0"/><stop offset=".72" stopColor="#ffb3a0"/></linearGradient>
        <linearGradient id="a2" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#ff8b6b"/><stop offset="1" stopColor="#ff5a47"/></linearGradient>
        <linearGradient id="a3" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stopColor="#5f83ff"/><stop offset="1" stopColor="#1c37b8"/></linearGradient>
        <linearGradient id="a4" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stopColor="#2b4be0"/><stop offset="1" stopColor="#0d1a66"/></linearGradient>
        <linearGradient id="a5" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#2c45c4"/><stop offset=".5" stopColor="#ffd9cc"/><stop offset=".53" stopColor="#17267e"/><stop offset="1" stopColor="#5877ff"/></linearGradient>
        <clipPath id="a6"><circle cx="560" cy="405" r="128"/></clipPath>
      </defs>
      <path fill="url(#a1)" d="M0 0h1200v750H0z"/>
      <circle cx="800" cy="330" r="150" fill="url(#a2)"/>
      <path fill="#f7a7a6" d="M0 455c160-50 300-60 470-22s330 10 730-48v365H0z" opacity=".75"/>
      <path fill="#7d8ff0" d="M0 505c220-80 380-40 560-14s400-62 640-46v305H0z"/>
      <path fill="url(#a3)" d="M0 570c190-20 330-96 520-64 230 38 420 90 680-6v250H0z"/>
      <path fill="#14268f" d="M520 506c110 30 90 110-40 150S260 730 240 750h960V500c-260 96-450 44-680 6z" opacity=".55"/>
      <ellipse cx="470" cy="534" rx="215" ry="17" fill="#0a1450" opacity=".55"/>
      <circle cx="560" cy="405" r="128" fill="url(#a5)"/>
      <g clipPath="url(#a6)"><path d="M420 420c60-30 120 12 180-6s80-20 100-4v40c-60 20-180 30-280 6z" fill="#3d5cf0"/><circle cx="640" cy="372" r="30" fill="#ff6a52"/><path d="M432 405a128 128 0 0 0 220 90 150 150 0 0 1-220-90z" fill="#0a1450" opacity=".5"/><ellipse cx="512" cy="330" rx="42" ry="20" fill="#fff" opacity=".85" transform="rotate(-32 512 330)"/></g>
      <path fill="url(#a4)" d="M0 668c250-70 420 34 640 20s360-94 560-74v136H0z"/>
      <path fill="none" stroke="#86a0ff" strokeWidth="3" opacity=".7" d="M0 668c250-70 420 34 640 20s360-94 560-74"/>
    </svg>
  );
}
