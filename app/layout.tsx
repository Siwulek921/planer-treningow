import type { Metadata } from "next";
import { Suspense } from "react";
import "bootstrap/dist/css/bootstrap.min.css";
import "./globals.css";
import Navbar from "../components/Navbar";

export const metadata: Metadata = {
  title: "Planer Treningów",
  description: "Plany treningowe PPL/UL/FBW, dziennik siłowni i porównanie postępów",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="pl">
      <body>
        <Suspense
          fallback={
            <nav
              className="navbar navbar-dark bg-dark shadow-sm"
              style={{ minHeight: "56px" }}
            />
          }
        >
          <Navbar />
        </Suspense>
        <main className="container py-4">{children}</main>
      </body>
    </html>
  );
}