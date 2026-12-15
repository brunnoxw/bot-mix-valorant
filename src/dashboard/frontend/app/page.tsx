import { ChevronDown, Trophy } from "lucide-react";
import { Suspense } from "react";
import { HERO_SPLASH, HomeFeatures, HomeHeader, HomeMarquee, HomeRanks, HomeSteps, HomeTitle } from "@/components/home/brand";
import { LoginButton } from "@/components/home/login-button";
import { LoginError } from "@/components/home/login-error";

export default function HomePage() {
  return (
    <div className="relative min-h-dvh bg-background">
      <header className="fixed inset-x-0 top-0 z-40 border-b border-foreground/10 bg-background/70 backdrop-blur-xl">
        <div className="mx-auto flex h-16 max-w-7xl items-center justify-between gap-4 px-5 sm:px-8">
          <HomeHeader />
          <div className="flex items-center gap-4">
            <a href="/rank" className="hidden items-center gap-2 text-xs font-bold tracking-[0.2em] text-foreground/60 uppercase transition-colors hover:text-foreground sm:flex">
              <Trophy className="size-4 text-primary" /> Ranking
            </a>
            <LoginButton variant="nav" />
          </div>
        </div>
      </header>

      <main>
        <section className="relative isolate flex min-h-[100svh] items-center overflow-hidden pt-16">
          <img src={HERO_SPLASH} alt="" className="absolute inset-0 -z-20 size-full object-cover opacity-45" />
          <div className="absolute inset-0 -z-10 bg-gradient-to-r from-background via-background/85 to-background/30" />
          <div className="absolute inset-0 -z-10 bg-gradient-to-t from-background via-transparent to-background/60" />
          <div className="val-stripes absolute inset-0 -z-10" />
          <div
            className="absolute top-0 right-[-8%] -z-10 hidden h-full w-[38%] bg-primary/[0.13] lg:block"
            style={{ clipPath: "polygon(28% 0, 100% 0, 100% 100%, 0 100%)" }}
          />

          <div className="mx-auto grid w-full max-w-7xl items-center gap-12 px-5 py-16 sm:px-8 lg:grid-cols-[1.25fr_0.75fr]">
            <div className="animate-fade-in-up min-w-0">
              <HomeTitle />
              <div className="mt-9 flex flex-col items-start gap-4">
                <LoginButton />
                <Suspense>
                  <LoginError />
                </Suspense>
              </div>
            </div>
            <div className="animate-fade-in-up animation-delay-200 hidden lg:block">
              <HomeSteps />
            </div>
          </div>

          <a href="#recursos" className="absolute bottom-6 left-1/2 flex -translate-x-1/2 flex-col items-center gap-1 text-[10px] font-bold tracking-[0.3em] text-foreground/40 uppercase hover:text-foreground">
            Role <ChevronDown className="size-4 animate-bounce" />
          </a>
        </section>

        <HomeMarquee />

        <section id="recursos" className="relative py-20 lg:py-28">
          <div className="mx-auto max-w-7xl px-5 sm:px-8">
            <div className="mb-12 flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
              <div>
                <p className="mb-2 flex items-center gap-3 font-display text-xl tracking-[0.3em] text-primary uppercase">
                  <span className="h-px w-10 bg-primary" /> Recursos
                </p>
                <h2 className="font-display text-6xl leading-[0.85] uppercase sm:text-7xl">
                  Feito para
                  <br />o seu servidor
                </h2>
              </div>
              <p className="max-w-sm text-sm leading-relaxed text-foreground/55">
                Só servidores liberados pelo dono do bot entram, e cada um tem o próprio ranking e as próprias regras.
              </p>
            </div>
            <HomeFeatures />
          </div>
        </section>

        <section className="relative border-t border-foreground/10 py-20">
          <div className="mx-auto max-w-7xl px-5 sm:px-8">
            <div className="mb-10 text-center">
              <p className="mb-2 font-display text-xl tracking-[0.3em] text-primary uppercase">Rank oficial no balanceamento</p>
              <h2 className="font-display text-5xl leading-none uppercase sm:text-6xl">Do Ferro ao Radiante</h2>
            </div>
            <HomeRanks />
          </div>
        </section>
      </main>

      <footer className="border-t border-foreground/10 py-8">
        <div className="mx-auto flex max-w-7xl flex-col gap-3 px-5 text-xs text-foreground/40 sm:flex-row sm:items-center sm:justify-between sm:px-8">
          <HomeHeader />
          <p className="max-w-xl sm:text-right">
            Projeto independente, sem afiliação com a Riot Games. VALORANT e suas imagens são marcas e propriedade da Riot Games, Inc.
          </p>
        </div>
      </footer>
    </div>
  );
}
