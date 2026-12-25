import type { Metadata, Viewport } from "next";
import { Archivo, Martian_Mono } from "next/font/google";
import "./globals.css";

const archivo = Archivo({
  variable: "--font-archivo",
  subsets: ["latin"],
  axes: ["wdth"],
});

const martian = Martian_Mono({
  variable: "--font-martian",
  subsets: ["latin"],
});

export const metadata: Metadata = {
  title: "Semselo | Tire o selo de IA antes de postar",
  description:
    "Remova metadados e etiquetas de IA de imagens e vídeos direto no navegador, sem perder qualidade e sem enviar o arquivo.",
  authors: [{ name: "devglauber", url: "https://glaubermonteiro.vercel.app/" }],
  creator: "devglauber",
};

export const viewport: Viewport = { themeColor: "#1740ff" };

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="pt-BR" className={`${archivo.variable} ${martian.variable}`}>
      <body>{children}</body>
    </html>
  );
}
