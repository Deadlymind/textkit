import type { Metadata } from "next";
import { Lost } from "@/components/pages/lost";
import { Footer } from "@/components/shell/footer";
import { Header } from "@/components/shell/header";

export const metadata: Metadata = {
  title: "Page not found",
  robots: { index: false },
};

export default function NotFound() {
  return (
    <>
      <a href="#content" className="skip">
        Skip to the content
      </a>
      <Header />
      <main id="content" tabIndex={-1} className="wrap">
        <Lost />
      </main>
      <Footer />
    </>
  );
}
